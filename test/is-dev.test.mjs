// NB: the smallest check of the @tir.jp/is-dev wiring: the dev build must keep
//     every assertion (and the key lists), the prod build must remove them all
//     while keeping the one rethrow of openDialog(), and must still run.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createBundle } from "../scripts/rolldown.mjs";

const entryPoint = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "index.mjs");

// NB: dist/ uses the very same rolldown config, so the prod code tested here is
//     the shipped one. a data: url cannot resolve a bare specifier, so the one
//     external import of the generated code points at the real package file.
const hobUrl = import.meta.resolve("@tir.jp/hob");
const bundle = async (isDev) => {
  const build = await createBundle(isDev, entryPoint);
  const { output } = await build.generate({ format: "es", minify: true });
  return output[0].code.replaceAll('"@tir.jp/hob"', JSON.stringify(hobUrl));
};

// NB: one marker per dev-only check, so a throw which sneaks back in is caught.
// NB: a distinct comment makes each data: url a separate ESM instance.
const importBundle = async (code, label) => import(
  `data:text/javascript;base64,${Buffer.from(`${code}\n// ${label}`).toString("base64")}`
);

const devMarkers = [
  "found invalid parameters", // assertOnlyValidParams2
  "assertion failed", // assert
  "params.emitId must be a string",
  "params.styleTable must be a plain object",
  "params.html must be a string (deprecated)",
  "the document has no defaultView",
  "button is not shown",
];

test("dev keeps the assertions, prod eliminates them but keeps the rethrow", async () => {
  const [dev, prod] = await Promise.all([bundle(true), bundle(false)]);
  for (const marker of devMarkers) {
    assert.ok(dev.includes(marker), `dev build lost ${marker}`);
    assert.ok(!prod.includes(marker), `prod build kept ${marker}`);
  }
  // NB: the valid-key list is one shared const, and rolldown minifies its strings
  //     to template literals, so the quote style is not fixed here.
  const validKeyList = /(["`])allowEscapeKey\1,\1focusConfirm\1/;
  assert.match(dev, validKeyList);
  assert.doesNotMatch(prod, validKeyList);
  // NB: openDialog() rethrows a real failure of the host document. it stays.
  assert.match(prod, /catch\([^)]*\)\{throw/);
  assert.ok(prod.length < dev.length);
});

test("the prod build shows a dialog without the dev checks", async () => {
  const code = await bundle(false);
  const Sal = await importBundle(code, "prod-happy-path");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
  const savedDocument = globalThis.document;
  globalThis.document = dom.window.document; // NB: for Hob.build()
  try {
    // NB: a typo in params is ignored in prod (it was caught in dev already).
    const answer = Sal.fire({ text: "hello", nope: 1 });
    assert.equal(dom.window.document.getElementById("saltyalert-content").textContent, "hello");
    Sal.clickConfirm();
    assert.equal(await answer, true);
  } finally {
    Sal.emitCancel();
    if (savedDocument === undefined) { delete globalThis.document }
    else { globalThis.document = savedDocument }
    dom.window.close();
  }
});

// NB: the one throw which must survive a prod build, exercised with the same
//     fault injection as test/e2e.mjs (appendChild() throws just after append).
// NB: the dev build stops on assert(view) before attaching anything; the prod
//     build has no assert, so cleanup() must do the same work on its own.
test("the prod build cleans up a document without defaultView", async () => {
  const Sal = await importBundle(await bundle(false), "prod-no-default-view");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
  const savedDocument = globalThis.document;
  const detached = dom.window.document.implementation.createHTMLDocument("detached");
  globalThis.document = detached; // NB: for Hob.build()
  try {
    await assert.rejects(Sal.fire({ text: "x" }), /addEventListener/);
    assert.equal(detached.getElementById("saltyalert-layer"), null);
    assert.equal(Sal.getWindow(), undefined);
    assert.equal(Sal.emitConfirm(), false);
  } finally {
    if (savedDocument === undefined) { delete globalThis.document }
    else { globalThis.document = savedDocument }
    dom.window.close();
  }
});

test("the prod build still rejects and cleans up when opening fails", async () => {
  const Sal = await importBundle(await bundle(false), "prod-open-failure");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
  const savedDocument = globalThis.document;
  const doc = dom.window.document;
  globalThis.document = doc;
  try {
    const appendChild = doc.body.appendChild.bind(doc.body);
    doc.body.appendChild = (node) => {
      const result = appendChild(node);
      if (node.id === "saltyalert-layer") { throw new Error("boom") }
      return result;
    };
    await assert.rejects(Sal.fire({ text: "x" }), /boom/);
    assert.equal(doc.getElementById("saltyalert-layer"), null);
    assert.equal(Sal.getWindow(), undefined);
    assert.equal(Sal.emitConfirm(), false);
  } finally {
    if (savedDocument === undefined) { delete globalThis.document }
    else { globalThis.document = savedDocument }
    dom.window.close();
  }
});
