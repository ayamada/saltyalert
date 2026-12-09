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

// NB: state is a module singleton, so a test which leaves a dialog open would
//     otherwise make fire() of the next test queue forever. reset it through
//     its own keys, so a new field in src/state.mjs is cleaned up here without
//     a second list to maintain (and without adding an export to src/).
//     dynamic keys are test-only: no GCC ADVANCED pass over test/.
const resetState = () => {
  // NB: restoreFocus() is a 100ms timer on node's clock, not on jsdom's.
  //     stop it so a pending give-back cannot land in the next test.
  clearTimeout(state.restoreFocusTimeout);
  for (const key of Object.keys(state)) {
    if (Array.isArray(state[key])) { state[key].length = 0 }
    else { state[key] = undefined }
  }
};

const setupDom = (t) => {
  const dom = new JSDOM("<!doctype html><html><body><button id='host'>host</button></body></html>", { url: "http://localhost/" });
  const savedDocument = globalThis.document;
  globalThis.document = dom.window.document;
  t.after(() => {
    resetState();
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
  // NB: dev-only assertion of @tir.jp/is-dev (logs the offending keys).
  await assert.rejects(Sal.fire({ text: "x", nope: 1 }), /found invalid parameters/);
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

// NB: a string (or function) first item makes the whole array a Hiccup array,
//     even when it looks like plain text (see "html arrays" in README.md).
test("an html array starting with a string is a Hiccup array", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const answer = Sal.fire({ html: ["DIV", "Hello ", ["B", "world"]] });
  assert.equal(doc.querySelector("#saltyalert-content div div").textContent, "Hello world");
  assert.equal(doc.querySelector("#saltyalert-content b").textContent, "world");
  Sal.clickConfirm();
  await answer;
  const tagName = Sal.fire({ html: ["hello"] });
  assert.ok(doc.querySelector("#saltyalert-content hello"));
  Sal.clickConfirm();
  await tagName;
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

test("a second emit for a reserved dialog misses and keeps the first result", async (t) => {
  setupDom(t);
  const Sal = await importSal();
  const first = Sal.fire({ text: "1" });
  const second = Sal.fire({ text: "2", emitId: "b" });
  assert.equal(Sal.emitConfirm("b"), true);
  assert.equal(Sal.emitCancel("b"), false);
  assert.equal(Sal.emitDeny("b"), false);
  Sal.clickConfirm();
  assert.equal(await first, true);
  assert.equal(await second, true);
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

test("null in styleTable removes the inline style from the dom", async (t) => {
  setupDom(t);
  const Sal = await importSal();
  const answer = Sal.fire({ text: "x", styleTable: { windowDiv: { position: null } } });
  assert.equal(Sal.getWindow().style.position, "");
  assert.equal(Sal.getWindow().style.width, "50%");
  Sal.emitCancel();
  await answer;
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

// --- preempt: suspend the shown dialog and show the new one first ---

// NB: fire() shows a dialog synchronously, so each clickConfirm() below lands
//     on the dialog which was rebuilt at that very turn of the queue.
const textOfActive = (doc) => doc.getElementById("saltyalert-content").textContent;
const track = (name, answer, order) => answer.then((r) => order.push(`${name}:${r}`));

test("preempt shows itself first and puts the shown dialog back at the head", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const order = [];
  const answers = [
    track("A", Sal.fire({ text: "A" }), order),
    track("B", Sal.fire({ text: "B" }), order),
    track("C", Sal.fire({ text: "C" }), order),
  ];
  assert.equal(textOfActive(doc), "A");
  answers.push(track("X", Sal.fire({ text: "X", preempt: true }), order));
  assert.equal(textOfActive(doc), "X");
  assert.equal(doc.querySelectorAll("#saltyalert-layer").length, 1);
  assert.ok(Sal.getWindow());
  // NB: X -> A (rebuilt) -> B -> C, and the resolves follow the queue order.
  for (const expected of ["X", "A", "B", "C"]) {
    assert.equal(textOfActive(doc), expected);
    Sal.clickConfirm();
  }
  await Promise.all(answers);
  assert.deepEqual(order, ["X:true", "A:true", "B:true", "C:true"]);
  assert.equal(Sal.getWindow(), undefined);
});

test("repeated preempts are LIFO", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const order = [];
  const answers = [
    track("A", Sal.fire({ text: "A" }), order),
    track("B", Sal.fire({ text: "B" }), order),
  ];
  answers.push(track("X", Sal.fire({ text: "X", preempt: true }), order));
  assert.equal(textOfActive(doc), "X");
  answers.push(track("Y", Sal.fire({ text: "Y", preempt: true }), order));
  assert.equal(textOfActive(doc), "Y");
  for (const expected of ["Y", "X", "A", "B"]) {
    assert.equal(textOfActive(doc), expected);
    Sal.clickConfirm();
  }
  await Promise.all(answers);
  assert.deepEqual(order, ["Y:true", "X:true", "A:true", "B:true"]);
});

test("a suspended dialog's old button cannot clean up the preempting dialog", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const a = Sal.fire({ text: "A" });
  const oldButton = Sal.getConfirmButton();
  const x = Sal.fire({ text: "X", preempt: true });
  assert.equal(textOfActive(doc), "X");
  // NB: the host kept this node. its closeDialog is disabled by the suspend.
  oldButton.click();
  assert.equal(textOfActive(doc), "X");
  assert.ok(Sal.getWindow());
  assert.equal(Sal.emitConfirm(), true);
  assert.equal(await x, true);
  assert.equal(textOfActive(doc), "A");
  Sal.clickConfirm();
  assert.equal(await a, true);
});

test("a preempt does not lose the focus which has to be returned", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const host = doc.getElementById("host");
  host.focus();
  const a = Sal.fire({ text: "A" });
  const x = Sal.fire({ text: "X", preempt: true });
  assert.equal(doc.activeElement.id, "saltyalert-window");
  Sal.clickConfirm();
  assert.equal(textOfActive(doc), "A");
  assert.equal(doc.activeElement.id, "saltyalert-window");
  Sal.clickConfirm();
  await Promise.all([a, x]);
  assert.equal(doc.activeElement.tagName, "BODY");
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.equal(doc.activeElement, host);
});

test("an emitId settles a suspended dialog without showing it again", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const a = Sal.fire({ text: "A", emitId: "a" });
  const b = Sal.fire({ text: "B" });
  const x = Sal.fire({ text: "X", preempt: true });
  assert.equal(Sal.emitDeny("a"), true);
  assert.equal(textOfActive(doc), "X");
  Sal.clickConfirm();
  // NB: A's turn resolves its reserved result without being shown; B is next.
  assert.equal(textOfActive(doc), "B");
  Sal.clickConfirm();
  assert.equal(await a, false);
  assert.equal(await x, true);
  assert.equal(await b, true);
});

test("a preempting dialog which fails to open lets the suspended one come back", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const a = Sal.fire({ text: "A" });
  const appendChild = doc.body.appendChild.bind(doc.body);
  const original = doc.body.appendChild;
  doc.body.appendChild = (node) => {
    const result = appendChild(node);
    if (node.querySelector?.("#saltyalert-content")?.textContent === "X") { throw new Error("boom") }
    return result;
  };
  t.after(() => { doc.body.appendChild = original });
  await assert.rejects(Sal.fire({ text: "X", preempt: true }), /boom/);
  assert.equal(doc.querySelectorAll("#saltyalert-layer").length, 1);
  assert.equal(textOfActive(doc), "A");
  Sal.clickConfirm();
  assert.equal(await a, true);
});

test("preempt is effective only when it is exactly true", async (t) => {
  const { doc } = setupDom(t);
  const Sal = await importSal();
  const a = Sal.fire({ text: "A" });
  const b = Sal.fire({ text: "B", preempt: "false" });
  const c = Sal.fire({ text: "C", preempt: 1 });
  assert.equal(textOfActive(doc), "A");
  Sal.clickConfirm();
  assert.equal(textOfActive(doc), "B");
  Sal.clickConfirm();
  assert.equal(textOfActive(doc), "C");
  Sal.clickConfirm();
  assert.deepEqual(await Promise.all([a, b, c]), [true, true, true]);
});

test("preempt on an empty queue behaves like a normal fire", async (t) => {
  setupDom(t);
  const Sal = await importSal();
  const answer = Sal.fire({ text: "X", preempt: true });
  assert.equal(Sal.emitDeny(), true);
  assert.equal(await answer, false);
});
