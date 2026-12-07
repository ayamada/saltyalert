// NB: unit tests of one dialog's lifecycle in node + jsdom. these are not e2e
//     checks: css layout, real key presses and the focus trap (getClientRects()
//     is always empty in jsdom) stay in test/e2e.mjs with playwright.
// NB: saltyalert reads the document/window from the nodes which hob built, so
//     only Hob.build() needs a global. that is globalThis.document alone.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { state } from "../src/state.mjs";

const importSal = () => import("../src/index.mjs");

const setupDom = (t) => {
  const dom = new JSDOM("<!doctype html><html><body><button id='host'>host</button></body></html>", { url: "http://localhost/" });
  const savedDocument = globalThis.document;
  globalThis.document = dom.window.document;
  t.after(() => {
    // NB: restoreFocus() is a 100ms timer on node's clock, not on jsdom's.
    //     stop it so a pending give-back cannot land in the next test.
    clearTimeout(state.restoreFocusTimeout);
    // NB: state is a module singleton, so a test which leaves a dialog open
    //     would otherwise make fire() of the next test queue forever.
    state.requestQueue.length = 0;
    state.activeEmit = undefined;
    state.activeEmitId = undefined;
    state.elementTable = undefined;
    state.previousActiveElement = undefined;
    state.restoreFocusTimeout = undefined;
    if (savedDocument === undefined) { delete globalThis.document }
    else { globalThis.document = savedDocument }
    dom.window.close();
  });
  return { dom, doc: dom.window.document, win: dom.window };
};

const settle = async (Sal, params, press, expected) => {
  const answer = Sal.fire(params);
  press();
  assert.equal(await answer, expected);
};

// NB: this one must stay first: every later test installs a document.
test("importing the public api needs no global window or document", async () => {
  assert.equal(typeof globalThis.document, "undefined");
  assert.equal(typeof globalThis.window, "undefined");
  const Sal = await importSal();
  assert.equal(typeof Sal.fire, "function");
  assert.equal(typeof Sal.emitResult, "function");
  assert.equal(Sal.getWindow(), undefined);
});

test("a dialog opens and is cleaned up with only globalThis.document", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  assert.equal(typeof globalThis.window, "undefined");
  const answer = Sal.fire({ text: "hello" });
  // NB: fire() shows the dialog synchronously, so a node test needs no flush.
  assert.ok(doc.getElementById("saltyalert-layer"));
  assert.equal(doc.getElementById("saltyalert-content").textContent, "hello");
  assert.equal(doc.activeElement.id, "saltyalert-window");
  Sal.clickConfirm();
  assert.equal(await answer, true);
  assert.equal(doc.getElementById("saltyalert-layer"), null);
  assert.equal(Sal.getWindow(), undefined);
  assert.equal(Sal.emitConfirm(), false);
});

test("the three button slots resolve true / false / undefined", async (t) => {
  setupDom(t);
  const Sal = await importSal();
  await settle(Sal, { text: "x" }, () => Sal.clickConfirm(), true);
  await settle(Sal, { text: "x", showDenyButton: true }, () => Sal.clickDeny(), false);
  await settle(Sal, { text: "x", showCancelButton: true }, () => Sal.clickCancel(), undefined);
});

test("clickConfirm() throws when the button is hidden", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const answer = Sal.fire({ text: "x", showConfirmButton: false, showCancelButton: true });
  assert.throws(() => Sal.clickConfirm(), /confirm button is not shown/);
  assert.ok(doc.getElementById("saltyalert-layer"));
  Sal.clickCancel();
  await answer;
});

test("a bad params rejects without leaving a dialog behind", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  await assert.rejects(Sal.fire({ text: "x", nope: 1 }), /found unknown keys: nope/);
  await assert.rejects(Sal.fire({ text: "x", emitId: 1 }), /emitId must be a string/);
  assert.equal(doc.getElementById("saltyalert-layer"), null);
  assert.equal(Sal.getWindow(), undefined);
});

test("a params.html array of plain values uses the dialog's own document", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const answer = Sal.fire({ html: [1, "two", null] });
  assert.equal(doc.getElementById("saltyalert-content").textContent, "1two");
  Sal.clickConfirm();
  await answer;
});

test("Escape is handled on document.defaultView and the listener is removed", async (t) => {
  const { doc, win } = setupDom(t);
  const Sal = await importSal();
  let reachedDocument = 0;
  doc.addEventListener("keydown", () => { reachedDocument += 1 }, false);
  const answer = Sal.fire({ text: "x", allowEscapeKey: true });
  // NB: a bubble from the body passes through window's capture listener, so
  //     this proves it lives on defaultView (globalThis.window stays absent).
  //     dispatching on the window itself is not a real keydown: its target is
  //     the Window, which is not a Node.
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(await answer, undefined);
  assert.equal(reachedDocument, 0);
  // NB: after cleanup a keydown must reach the host document again.
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "a", bubbles: true }));
  assert.equal(reachedDocument, 1);
});

test("an emitId reserves a queued dialog without ever showing it", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const first = Sal.fire({ text: "1" });
  const second = Sal.fire({ text: "2", emitId: "b" });
  assert.equal(doc.getElementById("saltyalert-content").textContent, "1");
  assert.equal(Sal.emitConfirm("b"), true);
  assert.equal(doc.getElementById("saltyalert-content").textContent, "1");
  Sal.clickConfirm();
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(Sal.getWindow(), undefined);
});

test("the focus goes back to the element held before the first dialog", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const host = doc.getElementById("host");
  host.focus();
  const first = Sal.fire({ text: "1" });
  const second = Sal.fire({ text: "2" });
  assert.equal(doc.activeElement.id, "saltyalert-window");
  Sal.clickConfirm();
  await first;
  // NB: the queued dialog must not overwrite previousActiveElement with its
  //     own window, which is removed a moment later.
  assert.equal(doc.getElementById("saltyalert-content").textContent, "2");
  Sal.clickConfirm();
  await second;
  assert.equal(doc.activeElement.tagName, "BODY");
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.equal(doc.activeElement, host);
});

test("a document without defaultView rejects without leaving an overlay", async (t) => {
  const { dom } = setupDom(t);
  const Sal = await importSal();
  const detached = dom.window.document.implementation.createHTMLDocument("detached");
  globalThis.document = detached;
  await assert.rejects(Sal.fire({ text: "x" }), /defaultView/);
  assert.equal(detached.getElementById("saltyalert-layer"), null);
  assert.equal(Sal.getWindow(), undefined);
});
