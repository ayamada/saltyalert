// e2e checks for the dom hooks (fixed ids) and the button pressing api.
// run: npm run test:e2e
// NB: PLAYWRIGHT_BROWSERS_PATH is set by the test:e2e script in package.json.
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = join(rootDir, "tmp", "saltyalert.e2e.js");

const elementIds = [
  "saltyalert-layer",
  "saltyalert-backdrop",
  "saltyalert-window",
  "saltyalert-content",
  "saltyalert-buttons",
  "saltyalert-confirm",
  "saltyalert-deny",
  "saltyalert-cancel",
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
// NB: setContent() rebuilds the document, so it must run before addScriptTag().
await page.goto("about:blank");
await page.setContent(`<!doctype html><body>
<button id="host-btn" tabindex="0">host</button>
<script>
  window.__docKeys = [];
  document.addEventListener('keydown', (e) => window.__docKeys.push(e.key), false);
</script>
</body>`);
await page.addScriptTag({ path: bundlePath });

const activeElementId = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
const docKeys = () => page.evaluate(() => window.__docKeys);

const open = (params) => page.evaluate((p) => {
  window.__settled = false;
  window.__result = undefined;
  window.__error = undefined;
  window.__docKeys = [];
  Sal.fire(p).then(
    (r) => { window.__result = r; window.__settled = true },
    (e) => { window.__error = String(e); window.__settled = true },
  );
}, params);

const getState = () => page.evaluate(() => ({
  settled: window.__settled,
  result: window.__result,
  error: window.__error,
}));

const closeIfOpen = async () => {
  await page.evaluate(() => Sal.emitCancel());
  await page.waitForTimeout(10);
};

const check = async (name, fn) => {
  await fn();
  await closeIfOpen();
  console.log(`ok - ${name}`);
};

await check("every element has its fixed id", async () => {
  await open({ text: "x", showDenyButton: true, showCancelButton: true });
  const found = await page.evaluate((ids) => ids.filter((id) => document.getElementById(id)), elementIds);
  assert.deepEqual(found, elementIds);
  const confirmText = await page.textContent("#saltyalert-confirm");
  assert.equal(confirmText, "OK");
});

await check("clicking the confirm button by id resolves true", async () => {
  await open({ text: "x" });
  await page.click("#saltyalert-confirm");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: true, error: undefined });
});

await check("clicking the deny button by id resolves false", async () => {
  await open({ text: "x", showDenyButton: true });
  await page.click("#saltyalert-deny");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: false, error: undefined });
});

await check("clicking the cancel button by id resolves undefined", async () => {
  await open({ text: "x", showCancelButton: true });
  await page.click("#saltyalert-cancel");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

await check("a hidden button cannot be clicked", async () => {
  await open({ text: "x", showConfirmButton: false, showCancelButton: true });
  await assert.rejects(() => page.click("#saltyalert-confirm", { timeout: 500 }));
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
});

await check("buttonsDiv does not exist when no button is shown", async () => {
  await open({ text: "x", showConfirmButton: false });
  assert.equal(await page.evaluate(() => document.getElementById("saltyalert-buttons")), null);
  assert.notEqual(await page.evaluate(() => document.getElementById("saltyalert-window")), null);
});

await check("clickConfirm() throws when the button is not shown", async () => {
  await open({ text: "x", showConfirmButton: false, showCancelButton: true });
  const error = await page.evaluate(() => {
    try { Sal.clickConfirm(); return null } catch (e) { return String(e) }
  });
  assert.match(error, /confirm button is not shown/);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
});

await check("clickCancel() presses the real button", async () => {
  await open({ text: "x", showCancelButton: true });
  await page.evaluate(() => Sal.clickCancel());
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

await check("the backdrop can be clicked by id when allowOutsideClick is given", async () => {
  await open({ text: "x", allowOutsideClick: true });
  await page.click("#saltyalert-backdrop", { position: { x: 5, y: 5 } });
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

// --- sweetalert2's focusConfirm / stopKeydownPropagation / returnFocus ---

await check("the confirm button is focused when focusConfirm is given", async () => {
  await open({ text: "x", showCancelButton: true, focusConfirm: true });
  assert.equal(await activeElementId(), "saltyalert-confirm");
});

await check("the deny button is focused when the confirm button is hidden", async () => {
  await open({ text: "x", showConfirmButton: false, showDenyButton: true, showCancelButton: true, focusConfirm: true });
  assert.equal(await activeElementId(), "saltyalert-deny");
});

await check("the cancel button is focused when the confirm and deny buttons are hidden", async () => {
  await open({ text: "x", showConfirmButton: false, showCancelButton: true, focusConfirm: true });
  assert.equal(await activeElementId(), "saltyalert-cancel");
});

await check("the window itself is focused when no button is shown", async () => {
  await open({ text: "x", showConfirmButton: false, focusConfirm: true });
  assert.equal(await activeElementId(), "saltyalert-window");
});

// NB: focusConfirm defaults to false, because a confirm button which has the
//     focus is pressed by a stray Enter / Space.
await check("the window is focused by default, not the confirm button", async () => {
  await open({ text: "x", showCancelButton: true });
  assert.equal(await activeElementId(), "saltyalert-window");
});

await check("Enter does nothing by default", async () => {
  await open({ text: "x" });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(30);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
});

await check("Space does nothing by default", async () => {
  await open({ text: "x" });
  await page.keyboard.press(" ");
  await page.waitForTimeout(30);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
});

await check("Enter presses the focused confirm button when focusConfirm is given", async () => {
  await open({ text: "x", focusConfirm: true });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: true, error: undefined });
});

// --- allowEscapeKey (defaults to false) ---

await check("Esc does nothing by default", async () => {
  await open({ text: "x" });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(30);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
});

await check("Esc resolves undefined when allowEscapeKey is given", async () => {
  await open({ text: "x", allowEscapeKey: true });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

await check("Esc works without a cancel button too", async () => {
  await open({ text: "x", showCancelButton: false, allowEscapeKey: true });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

// NB: the escape key must work wherever the focus is, so it is handled at
//     window (capture) and not at layerDiv (which never sees a keydown whose
//     target is document.body).
await check("Esc works even after the backdrop is clicked and the focus is on the body", async () => {
  await open({ text: "x", allowEscapeKey: true });
  await page.click("#saltyalert-backdrop", { position: { x: 5, y: 5 } });
  assert.equal(await activeElementId(), "BODY");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

await check("the escape keydown does not reach the document", async () => {
  await open({ text: "x", allowEscapeKey: true });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await docKeys(), []);
});

await check("focusConfirm and allowEscapeKey are not unknown params", async () => {
  await open({ text: "x", focusConfirm: true, allowEscapeKey: true });
  assert.equal(await activeElementId(), "saltyalert-confirm");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: undefined, error: undefined });
});

// --- the focus trap (Tab never leaves the dialog) ---

// NB: the buttons are laid out cancel / deny / confirm in the dom because
//     reverseButtons defaults to true.
await check("Tab cycles through the buttons of the dialog", async () => {
  await open({ text: "x", showDenyButton: true, showCancelButton: true });
  assert.equal(await activeElementId(), "saltyalert-window");
  const seen = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    seen.push(await activeElementId());
  }
  assert.deepEqual(seen, ["saltyalert-cancel", "saltyalert-deny", "saltyalert-confirm", "saltyalert-cancel"]);
});

await check("Tab never reaches the host page", async () => {
  await open({ text: "x", showDenyButton: true, showCancelButton: true });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => {
      const layer = document.getElementById("saltyalert-layer");
      return !!layer && layer.contains(document.activeElement);
    });
    assert.equal(inside, true);
  }
});

await check("Shift+Tab cycles backwards through the buttons", async () => {
  await open({ text: "x", showDenyButton: true, showCancelButton: true, focusConfirm: true });
  assert.equal(await activeElementId(), "saltyalert-confirm");
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
    seen.push(await activeElementId());
  }
  assert.deepEqual(seen, ["saltyalert-deny", "saltyalert-cancel", "saltyalert-confirm"]);
});

await check("Tab keeps the focus on the window when no button is shown", async () => {
  await open({ text: "x", showConfirmButton: false });
  await page.keyboard.press("Tab");
  assert.equal(await activeElementId(), "saltyalert-window");
});

await check("a keydown in the dialog does not reach the document", async () => {
  await open({ text: "x" });
  await page.keyboard.press("a");
  assert.deepEqual(await docKeys(), []);
});

await check("a keydown does not reach the document even after the content is clicked", async () => {
  await open({ text: "x" });
  // NB: clicking a non focusable element would move the focus to document.body,
  //     but the window is focusable (tabIndex=-1) so it stays in the dialog.
  await page.click("#saltyalert-content");
  assert.equal(await activeElementId(), "saltyalert-window");
  await page.keyboard.press("b");
  assert.deepEqual(await docKeys(), []);
});

await check("a keydown does not reach the document even after the backdrop is clicked", async () => {
  await open({ text: "x" });
  // NB: the backdrop is not focusable, so the focus really falls back to
  //     document.body here and a keydown does not go through the dialog.
  await page.click("#saltyalert-backdrop", { position: { x: 5, y: 5 } });
  assert.equal(await activeElementId(), "BODY");
  await page.keyboard.press("d");
  assert.deepEqual(await docKeys(), []);
});

await check("a keydown reaches the document again after the dialog is closed", async () => {
  await open({ text: "x" });
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settled);
  await page.evaluate(() => { window.__docKeys = [] });
  await page.keyboard.press("c");
  assert.deepEqual(await docKeys(), ["c"]);
});

await check("getWindow() is undefined again after the dialog is closed", async () => {
  await open({ text: "x" });
  assert.notEqual(await page.evaluate(() => Sal.getWindow()), null);
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settled);
  const got = await page.evaluate(() => [Sal.getWindow(), Sal.getConfirmButton()]);
  assert.deepEqual(got, [undefined, undefined]);
});

// --- layout ---

// NB: the paddings and the gaps must not depend on which of the three blocks
//     (title / content / buttons) exist. the window is `min-height: 25%`, so a
//     short dialog always has free space to distribute, and that is exactly
//     what used to be spread between the content and the buttons.
const layoutOf = () => page.evaluate(() => {
  const rect = (el) => el.getBoundingClientRect();
  const win = document.getElementById("saltyalert-window");
  const title = document.getElementById("saltyalert-title");
  const content = document.getElementById("saltyalert-content");
  const buttons = document.getElementById("saltyalert-buttons");
  const button = buttons && [...buttons.querySelectorAll("button")].find((b) => b.getClientRects().length);
  const w = rect(win);
  // NB: the top of the content must be reachable by scrolling, so it is
  //     measured at scrollTop 0.
  win.scrollTop = 0;
  // NB: the blocks of the window (its flex items), not the button inside the
  //     buttons block: the outer gaps are the free space of the window.
  const blocks = [title, content, buttons].filter(Boolean);
  const upper = [title, content].filter(Boolean);
  const upperBottom = upper.length ? Math.max(...upper.map((el) => rect(el).bottom)) : null;
  return {
    windowScrolls: win.scrollHeight > win.clientHeight + 1,
    gapTop: blocks.length ? rect(blocks[0]).top - w.top : null,
    contentTop: content ? rect(content).top - w.top : null,
    gapTitleToText: (title && content) ? rect(content).top - rect(title).bottom : null,
    gapToButton: (button && upperBottom != null) ? rect(button).top - upperBottom : null,
    gapBottom: blocks.length ? w.bottom - rect(blocks[blocks.length - 1]).bottom : null,
    contentScrolls: content ? content.scrollHeight > content.clientHeight + 1 : null,
    buttonVisible: button ? (rect(button).top >= w.top - 0.5 && rect(button).bottom <= w.bottom + 0.5) : null,
  };
});

const near = (actual, expected, name) => {
  assert.ok(Math.abs(actual - expected) <= 1.5, `${name}: got ${actual}, expected about ${expected}`);
};

// NB: the 1rem padding of the window plus its 0.1rem border.
const outerGap = 17;
const longText = "This is a fairly long sentence used to overflow the dialog window. ".repeat(40);

for (const [name, params] of [
  ["title, text and buttons", { title: "hello", text: "hi!" }],
  ["text and buttons", { text: "hi!" }],
  ["title and buttons", { title: "hello" }],
  ["buttons only", {}],
  ["title and text", { title: "hello", text: "hi!", showConfirmButton: false }],
  ["text only", { text: "hi!", showConfirmButton: false }],
  ["title only", { title: "hello", showConfirmButton: false }],
]) {
  await check(`layout: ${name}`, async () => {
    await open(params);
    const l = await layoutOf();
    // NB: the window is min-height: 25%, so a short dialog has free space. it
    //     must go above the first block and below the last one (the blocks are
    //     centered as a group), never between them.
    assert.ok(l.gapTop >= outerGap - 1.5, `gapTop is smaller than the padding: ${l.gapTop}`);
    near(l.gapBottom - l.gapTop, 0, "gapBottom - gapTop");
    if (l.gapTitleToText !== null) { near(l.gapTitleToText, 8, "gapTitleToText") }
    if (l.gapToButton !== null) { near(l.gapToButton, 16, "gapToButton") }
  });
}

await check("layout: a long content scrolls in the content, not in the window", async () => {
  await open({ title: "hello", text: longText });
  const l = await layoutOf();
  assert.equal(l.contentScrolls, true);
  assert.equal(l.windowScrolls, false);
  assert.equal(l.buttonVisible, true);
  near(l.gapTop, outerGap, "gapTop");
});

await check("layout: the top of a content which cannot shrink stays reachable", async () => {
  // NB: a centered overflow can never be scrolled back to its top, so the
  //     blocks must fall back to the start of the window instead (auto
  //     margins, not justify-content: center).
  await open({ title: "hello", text: longText, styleTable: { contentDiv: { minHeight: "40em" } } });
  const l = await layoutOf();
  assert.ok(l.contentTop > 0, `the content is clipped above the window: ${l.contentTop}`);
  assert.equal(l.windowScrolls, true);
});

await check("the title has its fixed id, and no title element without params.title", async () => {
  await open({ title: "hello", text: "hi!" });
  assert.equal(await page.textContent("#saltyalert-title"), "hello");
  assert.equal(await page.textContent("#saltyalert-content"), "hi!");
  await page.evaluate(() => Sal.emitCancel());
  await page.waitForTimeout(10);
  await open({ text: "hi!" });
  assert.equal(await page.evaluate(() => document.getElementById("saltyalert-title")), null);
  assert.equal(await page.evaluate(() => Sal.getTitle()), undefined);
});

// NB: the focus is given back 100ms after the dialog is closed (sweetalert2
//     does the same to avoid a keyup which re-triggers the dialog, its issue 900).
const restoreFocusDelay = 100;

await page.focus("#host-btn");
await open({ text: "x" });
assert.equal(await activeElementId(), "saltyalert-window");
await page.evaluate(() => Sal.clickConfirm());
await page.waitForFunction(() => window.__settled);
assert.equal(await activeElementId(), "BODY");
await page.waitForTimeout(restoreFocusDelay + 50);
assert.equal(await activeElementId(), "host-btn");
await page.waitForTimeout(restoreFocusDelay); // let the queue be clean
console.log("ok - the focus goes back to the host element after the dialog is closed");

// NB: the pending restore of a dialog must not steal the focus of the next one
await page.focus("#host-btn");
await page.evaluate(() => {
  window.__queued = [];
  Sal.fire({ text: "1" }).then((r) => window.__queued.push(r));
  Sal.fire({ text: "2" }).then((r) => window.__queued.push(r));
});
await page.waitForTimeout(20);
await page.evaluate(() => Sal.clickConfirm());
await page.waitForTimeout(restoreFocusDelay + 50);
assert.equal(await activeElementId(), "saltyalert-window");
await page.evaluate(() => Sal.clickConfirm());
await page.waitForFunction(() => window.__queued?.length === 2);
await page.waitForTimeout(restoreFocusDelay + 50);
assert.equal(await activeElementId(), "host-btn");
assert.deepEqual(await page.evaluate(() => window.__queued), [true, true]);
console.log("ok - queued dialogs keep the focus until the last one is closed");

// --- emitResult targeting: params.emitId and emit*(emitId) ---

// NB: undefined is recorded as the string "undef" so that it survives the
//     serialization of page.evaluate() inside an array.
const openMany = (paramsList) => page.evaluate((list) => {
  window.__results = [];
  window.__errors = [];
  window.__settledCount = 0;
  for (const p of list) {
    Sal.fire(p).then(
      (r) => { window.__results.push(r === undefined ? "undef" : r); window.__settledCount++ },
      (e) => { window.__errors.push(String(e)); window.__settledCount++ },
    );
  }
}, paramsList);

const getManyState = () => page.evaluate(() => ({
  results: window.__results,
  errors: window.__errors,
  count: window.__settledCount,
}));

const isOpen = () => page.evaluate(() => Sal.getWindow() !== undefined);
const contentText = () => page.textContent("#saltyalert-content");

const closeAll = async () => {
  for (let i = 0; i < 10; i++) {
    if (!(await isOpen())) { break }
    await page.evaluate(() => Sal.emitCancel());
    await page.waitForTimeout(10);
  }
  await page.waitForTimeout(restoreFocusDelay + 50); // let the queue be clean
};

const checkMany = async (name, fn) => {
  await fn();
  await closeAll();
  console.log(`ok - ${name}`);
};

await check("an emitId never hits a dialog which has no emitId", async () => {
  await open({ text: "x" });
  assert.equal(await page.evaluate(() => Sal.emitCancel("other")), false);
  assert.equal(await page.evaluate(() => Sal.emitConfirm("other")), false);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
  assert.equal(await isOpen(), true);
});

await check("emitConfirm(emitId) resolves the dialog which was fired with it", async () => {
  await open({ text: "x", emitId: "a" });
  assert.equal(await page.evaluate(() => Sal.emitConfirm("a")), true);
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: true, error: undefined });
});

await check("an emitId does not hit a dialog which has another emitId", async () => {
  await open({ text: "x", emitId: "a" });
  assert.equal(await page.evaluate(() => Sal.emitCancel("b")), false);
  assert.deepEqual(await getState(), { settled: false, result: undefined, error: undefined });
  assert.equal(await isOpen(), true);
});

await check("a dialog with an emitId is still closed by an emit without one", async () => {
  await open({ text: "x", emitId: "a" });
  assert.equal(await page.evaluate(() => Sal.emitConfirm()), true);
  await page.waitForFunction(() => window.__settled);
  assert.deepEqual(await getState(), { settled: true, result: true, error: undefined });
});

await check("an emitId which matches nothing returns false", async () => {
  assert.equal(await isOpen(), false);
  assert.equal(await page.evaluate(() => Sal.emitConfirm("nope")), false);
  assert.equal(await page.evaluate(() => Sal.emitResult(true, "nope")), false);
});

await check("an emitId which is not a string is rejected", async () => {
  await open({ text: "x", emitId: 1 });
  await page.waitForFunction(() => window.__settled);
  const got = await getState();
  assert.equal(got.settled, true);
  assert.match(got.error, /emitId must be a string/);
  // NB: the check lives at the params boundary only, so an emit with a bad
  //     emitId does not throw: it matches nothing and returns false.
  await open({ text: "y", emitId: "a" });
  assert.equal(await page.evaluate(() => Sal.emitCancel(1)), false);
  assert.equal(await isOpen(), true);
});

// NB: a dialog which fails while it is being opened must not leave the overlay
//     and the keydown handler behind, or the host page would stay covered by an
//     overlay which can never be closed, with every key swallowed. the failure
//     is forced here by making appendChild() throw just after it appended.
await check("a dialog which fails while it is opened is cleaned up", async () => {
  await page.evaluate(() => {
    const appendChild = document.body.appendChild.bind(document.body);
    window.__restoreAppendChild = () => { document.body.appendChild = appendChild };
    document.body.appendChild = (node) => {
      const result = appendChild(node);
      if (node.id === "saltyalert-layer") { throw new Error("boom") }
      return result;
    };
  });
  await open({ text: "x" });
  await page.waitForFunction(() => window.__settled);
  const got = await getState();
  assert.equal(got.settled, true);
  assert.match(got.error, /boom/);
  assert.equal(await page.evaluate(() => document.getElementById("saltyalert-layer")), null);
  assert.equal(await page.evaluate(() => Sal.getWindow()), undefined);
  assert.equal(await page.evaluate(() => Sal.emitConfirm()), false);
  await page.keyboard.press("a");
  assert.deepEqual(await docKeys(), ["a"]);
  await page.evaluate(() => window.__restoreAppendChild());
});

await checkMany("a queued dialog gets its result without ever being shown", async () => {
  await openMany([{ text: "1" }, { text: "2", emitId: "b" }]);
  await page.waitForTimeout(20);
  assert.equal(await contentText(), "1");
  assert.equal(await page.evaluate(() => Sal.emitConfirm("b")), true);
  // NB: the active dialog is untouched, and the queued one is not resolved yet
  assert.equal(await contentText(), "1");
  assert.deepEqual(await getManyState(), { results: [], errors: [], count: 0 });
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settledCount === 2);
  assert.deepEqual(await getManyState(), { results: [true, true], errors: [], count: 2 });
  assert.equal(await isOpen(), false);
});

await checkMany("a reserved dialog keeps the resolve order of fire()", async () => {
  await openMany([{ text: "1" }, { text: "2", emitId: "b" }, { text: "3" }]);
  await page.waitForTimeout(20);
  assert.equal(await page.evaluate(() => Sal.emitCancel("b")), true);
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settledCount === 2);
  assert.deepEqual(await getManyState(), { results: [true, "undef"], errors: [], count: 2 });
  assert.equal(await contentText(), "3");
});

await checkMany("the result of a reserved dialog is decided only once", async () => {
  await openMany([{ text: "1" }, { text: "2", emitId: "b" }]);
  await page.waitForTimeout(20);
  assert.equal(await page.evaluate(() => Sal.emitConfirm("b")), true);
  assert.equal(await page.evaluate(() => Sal.emitCancel("b")), false);
  assert.equal(await page.evaluate(() => Sal.emitDeny("b")), false);
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settledCount === 2);
  assert.deepEqual(await getManyState(), { results: [true, true], errors: [], count: 2 });
});

await checkMany("a shared emitId hits the oldest dialog first", async () => {
  await openMany([{ text: "1", emitId: "d" }, { text: "2", emitId: "d" }]);
  await page.waitForTimeout(20);
  assert.equal(await contentText(), "1");
  assert.equal(await page.evaluate(() => Sal.emitCancel("d")), true);
  await page.waitForFunction(() => window.__settledCount === 1);
  assert.equal(await contentText(), "2");
  assert.equal(await page.evaluate(() => Sal.emitConfirm("d")), true);
  await page.waitForFunction(() => window.__settledCount === 2);
  assert.deepEqual(await getManyState(), { results: ["undef", true], errors: [], count: 2 });
});

// --- preempt: suspend the shown dialog and show the new one first ---

const fireManyPreempt = () => page.evaluate(() => {
  Sal.fire({ text: "X", preempt: true }).then(
    (r) => { window.__results.push(r === undefined ? "undef" : r); window.__settledCount++ },
    (e) => { window.__errors.push(String(e)); window.__settledCount++ },
  );
});

await checkMany("preempt shows itself first, then rebuilds the suspended dialog", async () => {
  await openMany([{ text: "A" }, { text: "B" }]);
  await page.waitForTimeout(20);
  assert.equal(await contentText(), "A");
  await fireManyPreempt();
  assert.equal(await contentText(), "X");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#saltyalert-layer").length), 1);
  // NB: the keydown capture of the suspended dialog must be gone, and the new
  //     one must still swallow every key before it reaches the host document.
  await page.evaluate(() => { window.__docKeys = [] });
  await page.keyboard.press("a");
  assert.deepEqual(await docKeys(), []);
  // NB: false marks the preempting dialog, which must resolve before A and B.
  await page.evaluate(() => Sal.emitDeny());
  assert.equal(await contentText(), "A");
  await page.evaluate(() => Sal.clickConfirm());
  assert.equal(await contentText(), "B");
  await page.evaluate(() => Sal.clickConfirm());
  await page.waitForFunction(() => window.__settledCount === 3);
  assert.deepEqual(await getManyState(), { results: [false, true, true], errors: [], count: 3 });
});

await checkMany("repeated preempts are LIFO", async () => {
  await openMany([{ text: "A" }, { text: "B" }]);
  await fireManyPreempt();
  assert.equal(await contentText(), "X");
  await page.evaluate(() => {
    Sal.fire({ text: "Y", preempt: true }).then(
      (r) => { window.__results.push(r); window.__settledCount++ },
    );
  });
  assert.equal(await contentText(), "Y");
  for (const expected of ["Y", "X", "A", "B"]) {
    assert.equal(await contentText(), expected);
    await page.evaluate(() => Sal.emitCancel());
    await page.waitForTimeout(10);
  }
  await page.waitForFunction(() => window.__settledCount === 4);
  assert.deepEqual((await getManyState()).count, 4);
});

// NB: a preempt is a suspension, so the focus must not go back to the host
//     element while the queue still has dialogs.
await page.focus("#host-btn");
await page.evaluate(() => {
  window.__results = [];
  window.__settledCount = 0;
  Sal.fire({ text: "A" }).then((r) => { window.__results.push(r); window.__settledCount++ });
});
await page.evaluate(() => {
  Sal.fire({ text: "X", preempt: true }).then((r) => { window.__results.push(r); window.__settledCount++ });
});
assert.equal(await contentText(), "X");
assert.equal(await activeElementId(), "saltyalert-window");
await page.evaluate(() => Sal.emitDeny());
assert.equal(await contentText(), "A");
assert.equal(await activeElementId(), "saltyalert-window");
// NB: the focus trap must work on the rebuilt dialog too.
await page.keyboard.press("Tab");
assert.equal(await activeElementId(), "saltyalert-confirm");
await page.evaluate(() => Sal.clickConfirm());
await page.waitForFunction(() => window.__settledCount === 2);
assert.deepEqual(await page.evaluate(() => window.__results), [false, true]);
assert.equal(await activeElementId(), "BODY");
await page.waitForTimeout(restoreFocusDelay + 50);
assert.equal(await activeElementId(), "host-btn");
console.log("ok - a preempt keeps the focus until the queue is empty");
await page.waitForTimeout(restoreFocusDelay);

await browser.close();
console.log("all e2e checks passed");
