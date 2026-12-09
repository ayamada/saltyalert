# saltyalert

I needed a minimal alternative to [sweetalert2](https://sweetalert2.github.io/) because it doesn't pass [Google Closure Compiler](https://www.npmjs.com/package/google-closure-compiler) (ADVANCED mode). So I built my saltyalert library. For most people, I recommend to use [sweetalert2](https://sweetalert2.github.io/) instead of saltyalert.

## Installation

```bash
npm install @tir.jp/saltyalert
```

NPM Package: [@tir.jp/saltyalert](https://www.npmjs.com/package/@tir.jp/saltyalert)

Node.js `^20.19.0 || >=22.12.0` (see `engines` in `package.json`) is required for importing the source entry, which uses JSON import attributes.

### Entry points

| import | file | contents |
| --- | --- | --- |
| `@tir.jp/saltyalert` (default) | `src/index.mjs` | unbundled ESM source, importing `@tir.jp/hob` / `@tir.jp/is-dev` with bare specifiers and `../package.json` as a JSON module |
| `@tir.jp/saltyalert/min` | `dist/saltyalert.min.mjs` | prod build (`IS_DEV=false`, every assertion eliminated) |
| `@tir.jp/saltyalert/full` | `dist/saltyalert.mjs` | dev build (`IS_DEV=true`, assertions kept) |

The default is the source, so a downstream bundler resolves `@tir.jp/hob` / `@tir.jp/is-dev` through the app's own `node_modules` instead of getting a second, inlined copy. `Sal.version` is read from `package.json`, so all three entry points report the real package version. Loading the raw source in a browser, without a bundler, needs JSON import attributes (Chrome 123+, Firefox 138+, Safari 17.2+) and an import map, so in practice the source goes through a bundler, which inlines the JSON.

Without a bundler define, `IS_DEV` is undefined and `@tir.jp/is-dev` treats it as dev, so the assertions stay on. Define `IS_DEV=false` for the prod behaviour, or use `/min`, which is required with Google Closure Compiler ADVANCED (see [Development](#development)).

### Loading from a CDN (unpkg)

`dist/saltyalert.mjs` imports [`@tir.jp/hob`](https://www.npmjs.com/package/@tir.jp/hob) with a bare specifier, which a browser cannot resolve on its own. This is also why `@tir.jp/hob` stays in `dependencies`. A page which loads saltyalert from a CDN therefore needs an import map which maps **both** packages:

```html
<script type="importmap">
{
  "imports": {
    "@tir.jp/saltyalert": "https://unpkg.com/@tir.jp/saltyalert/dist/saltyalert.min.mjs",
    "@tir.jp/hob": "https://unpkg.com/@tir.jp/hob/index.mjs"
  }
}
</script>
<script type="module">
import * as Sal from "@tir.jp/saltyalert";

await Sal.fire({ html: ["DIV", ["B", "Hello"], " from unpkg!"] });
</script>
```

Both URLs follow the `latest` tag, so they always load the newest release of each package. Pin a specific version (e.g. `https://unpkg.com/@tir.jp/hob@<version>/index.mjs`) if you need reproducible pages; a pinned `@tir.jp/hob` must satisfy the version range in saltyalert's `dependencies`.

## Usage

`saltyalert` exposes `fire(params)`, which is roughly compatible with `Swal.fire()` from sweetalert2 (see [Differences from sweetalert2](#differences-from-sweetalert2)).

```javascript
import * as Sal from "@tir.jp/saltyalert";

// Alert
await Sal.fire({
  text: "Hello, saltyalert!",
  showCancelButton: false,
  confirmButtonText: "OK",
});

// Confirm
const result = await Sal.fire({
  text: "Are you sure?",
  showCancelButton: true,
  confirmButtonText: "OK",
  cancelButtonText: "Cancel",
  allowOutsideClick: false,
});
if (result === true) {
  // confirmed
}

// Using html with a DOM Node
const el = document.createElement("div");
el.append("Hello ", Object.assign(document.createElement("b"), { textContent: userName }));
await Sal.fire({ html: el });

// Using html with Hob Hiccup (recommended)
await Sal.fire({
  html: ["DIV", "See ", ["A", {href: "https://github.com/ayamada/hob", target: "_blank"}, "hob document"]],
  showCancelButton: true,
});

// Or use Hob.build directly:
import * as Hob from "@tir.jp/hob";
await Sal.fire({ html: Hob.build(["DIV", ["B", "Hello"], " with ", ["I", "rich"], " content"]) });
```

### Parameters

| param | default | description |
| --- | --- | --- |
| `title` | `undefined` | shown as an `<h2>` above the content |
| `html` | `undefined` | a Hob Hiccup array (recommended, e.g. `["DIV", ["B", "hello"]]`) or a DOM `Node` (`HTMLElement` / `DocumentFragment`). `Node[]` is also accepted. **An array whose first item is a string or a function is always a Hiccup array**, not a `Node[]` (see the notes below). A string is deprecated: a `console.warn` is emitted and the string is treated as plain text (no `innerHTML` is used) |
| `text` | `undefined` | always treated as plain text. **ignored when `html` is given** (sweetalert2-compatible) |
| `showConfirmButton` | `true` | |
| `showDenyButton` | `false` | the third button, rendered between the cancel and the confirm button. The name comes from sweetalert2, but the slot itself is a plain second choice: see [Choices beyond yes or no](#choices-beyond-yes-or-no) |
| `showCancelButton` | `false` | |
| `confirmButtonText` | `"OK"` | |
| `denyButtonText` | `"No"` | the label of the deny button. It does not have to be a "no": see [Choices beyond yes or no](#choices-beyond-yes-or-no) |
| `cancelButtonText` | `"Cancel"` | |
| `reverseButtons` | `true` | when `true`, the buttons are ordered cancel / deny / confirm, i.e. the confirm button is on the right. NB: sweetalert2 defaults this to `false` |
| `allowOutsideClick` | `false` | when `true`, a click/tap on the backdrop closes the dialog and resolves it to `undefined`, exactly like the cancel button. NB: sweetalert2 defaults this to `true`, but saltyalert defaults to `false` because an unexpected outside click should not close a dialog |
| `allowEscapeKey` | `false` | when `true`, the Esc key closes the dialog and resolves it to `undefined`, exactly like the cancel button (it works even when no cancel button is shown). NB: sweetalert2 defaults this to `true`, but saltyalert defaults to `false` because an unexpected Esc should not close a dialog |
| `focusConfirm` | `false` | when `true`, the focus is put on the confirm button when the dialog is opened, so that Enter / Space presses it. When it is hidden, the deny button is focused, then the cancel button, then the window itself. NB: sweetalert2 defaults this to `true`, but saltyalert defaults to `false` because a confirm button which has the focus is pressed by a stray Enter / Space |
| `styleTable` | `{}` | see below |
| `emitId` | `undefined` | a string which lets `emitResult()` and friends target this dialog only. Not a sweetalert2 param. See [Targeting a dialog](#targeting-a-dialog-emitid) |
| `preempt` | `false` | when exactly `true` and a dialog is already open, show this one first: the shown dialog is suspended (not resolved) and shown again next. Not a sweetalert2 param. See [Preempting the queue](#preempting-the-queue) |

Notes:

- **Blocks**: the window is made of three blocks (title, content, buttons) and a block which has nothing to show is not rendered at all: the title without `title`, the content without `html` / `text`, the buttons when no button is visible. The blocks are centered in the window as a group, and a long content scrolls inside the content block so that the title and the buttons stay on the screen.
- **`styleTable`**: a table of inline styles per element (`windowDiv`, `titleDiv`, `contentDiv`, `innerContentDiv`, `buttonsDiv`, `commonButton`, `buttonConfirm`, `buttonDeny`, `buttonCancel`, `layerDiv`, `backdropDiv`). It is **deep-merged** into the built-in default styles, so a partial override keeps the rest of the defaults, and your value wins on conflict. Ex: `styleTable: {windowDiv: {backgroundColor: "#f00"}}`. To remove one default style, set its property to `null` (ex. `windowDiv: {position: null}`). To decide every style yourself, see [Replacing all styles](#replacing-all-styles). It must be a plain object: anything else (ex. `null`, an array) is caught by a **dev-only assertion** (removed in the prod build, see [Development](#development)).
- **`html` arrays**: the **first item decides how the whole array is read**. When it is a string or a function (a Hob tag / component), the array goes to `Hob.build()`: `["DIV", "hello"]` is one `<div>`, and `["hello"]` is a `<hello>` element. Otherwise it is a `Node[]`: `Node`s are appended as-is and other plain values become text nodes of the dialog's own document (so `[1, "two", null]` renders as `1two`). A plain list of strings such as `["Hello ", "world"]` is therefore **not** supported as text: use `text`, `html: "Hello world"` (deprecated, escaped), `Hob.build(["DIV", "Hello ", "world"])`, or a `Node[]` which starts with a `Node`.
- **Unknown params are rejected in the dev build**: `fire()` rejects with `Error: found invalid parameters` and the offending keys are logged, so that a typo or a sweetalert2-only param is noticed immediately. The prod build removes the check (see [Development](#development)).

### Return value

`fire()` returns a `Promise` which resolves to:

| result | pressed |
| --- | --- |
| `true` | confirm button |
| `false` | deny button |
| `undefined` | cancel button, the backdrop with `allowOutsideClick: true`, or Esc with `allowEscapeKey: true` |

NB: `false` and `undefined` are **both falsy**, so `if (result)` cannot tell the deny button from the cancel button. Compare with `=== true` / `=== false` when a third button is shown (see below).

### Choices beyond yes or no

The three buttons are named `confirm` / `deny` / `cancel` for sweetalert2 compatibility, but they are really three slots which resolve to three different values, and the deny slot is usually not a denial at all: the quit confirmation below offers two ways to quit (save, or quit without saving) and one way to stop (cancel), and nobody is denying anything. saltyalert therefore treats `deny` as the **name of the slot** only — nothing but the default label `"No"` suggests a negative answer, and `denyButtonText` replaces it.

For such a dialog, **write your own wrapper** which maps the three results to names of your own:

```javascript
// myapp/dialog.mjs — the vocabulary of the app, not of the dialog library
export const askQuit = async () => {
  const result = await Sal.fire({
    title: "Quit?",
    text: "There are unsaved changes.",
    confirmButtonText: "Save",
    showDenyButton: true, denyButtonText: "Don't save",
    showCancelButton: true, cancelButtonText: "Cancel",
  });
  // NB: never `if (result)`: false and undefined are both falsy
  return result === true ? "save" : result === false ? "discard" : "cancel";
};

switch (await askQuit()) {
  case "save": await doSave(); await doQuit(); break;
  case "discard": await doQuit(); break;
  default: break; // canceled: nothing happens
}
```

Why the wrapper instead of friendlier names in the library (say `showThirdButton` / `thirdButtonText`):

- **It fixes both halves of the problem.** The confusing part is not only the param name but also the returned `false` (which reads as "no" while it means "don't save"). The wrapper translates the params *and* the result, in one place, while an alias can only rename the param.
- **It stays cheap.** An alias would have to be repeated for every name which is derived from the deny slot (`styleTable.buttonDeny`, `#saltyalert-deny`, `getDenyButton()`, `clickDeny()`, `emitDeny()`), which doubles those parts of the API, the docs and the tests for a rename.
- **Names belong to the app anyway.** "Don't save", "Discard", "Skip", "Later" — each call site has its own word for the third button, and only the app knows it.

Beware that the queue also applies to a wrapper: two of them fired at once are shown one after the other (see [Queueing](#queueing)). A dialog fired with `preempt: true` jumps ahead of them.

### Focus and keyboard

- **Initial focus**: the focus always moves into the dialog when it is opened. By default it goes to the window itself, so that a stray Enter / Space cannot press a button. With `focusConfirm: true` it goes to the confirm button instead, or to the deny button, the cancel button and finally the window when they are hidden (sweetalert2's `focusConfirm`).
    - NB: the focus cannot stay on the host page, because stopping a `keydown` does not cancel its default action: a host `<input>` which kept the focus would still receive the typed text.
- **Enter / Space** press the focused button, so they only press a button when `focusConfirm: true` (or after the user tabbed to one). This is how sweetalert2 behaves too. The arrow keys are **not** bound (Tab is enough for at most three buttons, and the arrows are needed to scroll the content and to move the caret in an `html` input).
- **Esc** closes the dialog and resolves it to `undefined`, exactly like the cancel button, but only with `allowEscapeKey: true` (off by default, see [Parameters](#parameters)). It works wherever the focus is.
- **Tab** cycles through the focusable elements of the dialog (its buttons, and any `input`, `select`, `textarea`, link or `[tabindex]` element other than `-1` inside it), and it never leaves the dialog (sweetalert2's focus trap). Without it, Tab would reach the host page where Enter still activates the focused element.
- **Keydown propagation**: while a dialog is open, a `keydown` never reaches the host page, wherever the focus is (sweetalert2's `stopKeydownPropagation`, which is always on here). Note that the browser default action (F5, Ctrl+R, ...) is not canceled and that a listener which the host registered on `window` in the **capture** phase still receives the event.
- **Focus is returned** to the element which had it before the dialog was opened, 100ms after the dialog is closed (sweetalert2's `returnFocus`). The delay is needed because returning it synchronously lets the `keyup` of the closing key reach that element and re-open a dialog ([sweetalert2#900](https://github.com/sweetalert2/sweetalert2/issues/900)). With queued dialogs, the focus is returned when the last one is closed. Suspending a dialog for a preempt does **not** return the focus, and the dialog is focused again when it is rebuilt at its turn.
- A `keydown` during an IME composition is ignored, so that Esc while typing Japanese does not close the dialog.
- The propagation and the focus return are hard-coded and cannot be turned off with a param.

### Queueing

`fire()` can be called while another dialog is open: the requests are queued and the next dialog opens as soon as the current one is resolved. Only one dialog exists in the DOM at a time. Unless `preempt` is used, the queue is strictly `fire()` order. A queued dialog which gets a result through its `emitId` is resolved without ever being shown (see below).

### Preempting the queue

`fire({..., preempt: true})` cuts in front of everything. The dialog shown now is suspended, **not closed**: its `Promise` stays pending and its request is put back at the head of the queue, so it is shown again as soon as the preempting dialog is resolved. The rest of the queue keeps its order behind it. When no dialog is open, `preempt` changes nothing.

```javascript
Sal.fire({ text: "A" });                    // A is shown
Sal.fire({ text: "B" });                    // B is queued
Sal.fire({ text: "X", preempt: true });     // X is shown now, A goes back to the queue
// X resolves -> A is shown again -> B
```

- The queue goes `[A, B]` (A shown) -> `[X, A, B]` (X shown) -> `[A, B]` (A shown again). `preempt` is effective only when it is exactly `true`.
- Repeated preempts are **LIFO**: the newest preempting dialog wins, and a dialog which is suspended again keeps its place behind the ones which preempted it. A steady stream of preempts can starve a suspended dialog.
- **The resolve order is no longer `fire()` order**: the preempting `Promise` settles before the ones fired earlier. Code which assumes `fire()` order across an `await` must not mix in a preempt.
- A suspended dialog is **rebuilt from its params** at its turn, not restored as live DOM. Input values, the scroll position, the focus and any change made through `getContent()` are lost, and a `params.html` given as a DOM `Node`, a `DocumentFragment` or a `Node[]` is consumed by the first build and may come back empty. For a dialog which can be preempted, prefer `text`, a Hiccup array, or a string for `html`.
- `emitResult()` / `emit*(emitId)` and the `get*()` / `click*()` accessors always act on the dialog shown now. A reference to a suspended dialog's nodes (held from `getConfirmButton()`, etc.) points to detached nodes and does nothing.

### Targeting a dialog (`emitId`)

`fire()` may be called by several independent systems, but `emitResult()` and friends only ever hit the dialog which happens to be shown, so one system can close the dialog of another one by accident. `params.emitId` fixes that:

```javascript
const emitId = `shop-${++serial}`;
const result = await Sal.fire({ text: "Buy it?", emitId });
// ... in another place, without knowing which dialog is shown now:
Sal.emitCancel(emitId); // only ever hits the dialog above
```

- `emitResult(result, emitId)`, `emitConfirm(emitId)`, `emitDeny(emitId)` and `emitCancel(emitId)` only target a dialog which was fired with the same `emitId`. A dialog **without** an `emitId` is never hit by an `emitId`, and an emit **without** an `emitId` keeps hitting the active dialog, whichever it is (the legacy behaviour).
- When the target is still queued, it is **never shown**: it resolves with the given result as soon as its turn comes, so that queued dialogs keep resolving in queue order. This includes a dialog suspended by `preempt`: an emit for it settles it without showing it again.
- The dialog nearest the head of the queue wins when several dialogs share an `emitId` (the shown one is checked first), and the result of a dialog is decided only once (a further emit for the same dialog is ignored). With `preempt`, this is queue order, not the order in which `fire()` was called.
- They return `true` when a dialog really took the result, and `false` when nothing matched. `false` means that the target was already closed, that `fire()` has not been called with that `emitId` yet, or that its result was already decided by an earlier emit (a further emit for the same dialog is ignored).
- **`emitId` should be unique per dialog** (a serial suffix is enough). A delayed emit (a timer, etc) cannot tell a closed dialog from a newer one which reuses its `emitId`, so it would close the newer one; a preempt changes which dialog is shown, which makes a reused `emitId` easier to hit. Note that `fire()` queues the request synchronously, so an emit which runs after `fire()` returned always finds its target.
- `emitId` must be a string or omitted. Anything else makes `fire()` reject in the **dev build** (an assertion, not a `TypeError`). The check lives in the params only, so an `emit*` call with a non-string `emitId` does not throw: it matches nothing and returns `false`. The check is removed in the prod build, so pass a valid `emitId` from the start.
- `clickConfirm()` / `clickDeny()` / `clickCancel()` and the `get*()` accessors always work on the active dialog and take no `emitId` (they are for e2e tests).

### Replacing all styles

A partial `styleTable` keeps the built-in defaults of every property you do not mention. So `windowDiv: {...}` does **not** replace the whole `windowDiv`: its `position: fixed` and the centering stay. To decide every style yourself, first clear the defaults with `null`, then put your own styles on top. `Sal.fallbackStyleTable` gives the elements and properties to clear:

```js
import * as Sal from "@tir.jp/saltyalert";

// your styles, per element (only the elements you care about)
const mine = {
  windowDiv: {position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "20em", backgroundColor: "#0f0"},
  buttonConfirm: {color: "#000"},
};

// every default property becomes null (= removed), then mine is put on top
const styleTable = Object.fromEntries(
  Object.entries(Sal.fallbackStyleTable).map(([element, style]) => [
    element,
    {...Object.fromEntries(Object.keys(style).map((prop) => [prop, null])), ...mine[element]},
  ]),
);

Sal.fire({text: "hello", styleTable});
```

- An element which is not in `mine` gets no style at all, because all of its properties are `null`.
- To replace one element only, clear the properties of `Sal.fallbackStyleTable.windowDiv` in the same way, then put your own properties on top.
- Do not write `windowDiv: null` in a merged table: the default properties of `windowDiv` come back. Clear each property with `null` instead, as above.
- The result depends on the names of the defaults, not on their values. The layout is your responsibility: a window which is not given the centering styles is not centered.

### Other exports

- `Sal.version`: the package version string, read from `package.json` in the source entry and inlined as a single string into both prebuilt files.
- `Sal.fallbackStyleTable`: the built-in styles of a dialog, frozen two levels deep (writing to it throws). See [Replacing all styles](#replacing-all-styles).
- `Sal.emitResult(result, emitId)` / `emitConfirm(emitId)` / `emitDeny(emitId)` / `emitCancel(emitId)`: resolve a dialog as if a button was pressed. They work even when the dialog has no buttons at all (useful for timers). With an `emitId`, only that dialog is targeted and it stays untouched when it is still queued (see [Targeting a dialog](#targeting-a-dialog-emitid)). They return `true` when a dialog took the result. Prefer `clickConfirm()` etc in tests.
- `Sal.clickConfirm()` / `clickDeny()` / `clickCancel()`: press the real button element (see [e2e testing](#e2e-testing)).
- `Sal.get*()` (`getLayer()`, `getWindow()`, ...): the DOM elements of the active dialog, listed in [e2e testing](#e2e-testing).

## Unit testing in Node

Importing saltyalert needs **no DOM**. Module evaluation never reads `window`
or `document`, so an SPA module which only wraps `Sal.fire()` can be imported
in a plain `node --test` run (no jsdom, no browser). Keep `Sal.fire()` itself
out of module top level: firing a dialog during evaluation needs a document.

Actually showing a dialog does need a document. saltyalert resolves the
document and its window from the nodes which `@tir.jp/hob` built
(`ownerDocument` / `defaultView`), so it never reads the global `window` or
`document` itself. **The only global to set is `globalThis.document`**, and it
is required by `Hob.build()` (the only external global dependency of this
package). `globalThis.window` is not needed.

```javascript
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>");
globalThis.document = dom.window.document; // for Hob.build()
// globalThis.window stays untouched

const Sal = await import("@tir.jp/saltyalert");
const answer = Sal.fire({ text: "hello" }); // shown synchronously
assert.equal(dom.window.document.getElementById("saltyalert-content").textContent, "hello");
Sal.clickConfirm();
assert.equal(await answer, true);

delete globalThis.document;
dom.window.close();
```

`npm test` runs `test/*.test.mjs`, where `test/dialog.test.mjs` covers the
dialog lifecycle this way. Note the limits of jsdom: `getClientRects()` returns
nothing (so the Tab focus trap cannot be checked) and CSS layout is not
computed. Real key presses, the focus trap and the layout stay in
`test/e2e.mjs` with playwright (`npm run test:e2e`).

## e2e testing

Every dialog element has a fixed `id`, so a headless browser can drive the dialog without any internal knowledge. Only one dialog exists at a time (requests are queued), so these ids never collide.

| element | id |
| --- | --- |
| layer | `saltyalert-layer` |
| backdrop | `saltyalert-backdrop` |
| window (sweetalert2: popup) | `saltyalert-window` |
| title | `saltyalert-title` |
| content | `saltyalert-content` |
| buttons (sweetalert2: actions) | `saltyalert-buttons` |
| confirm button | `saltyalert-confirm` |
| deny button | `saltyalert-deny` |
| cancel button | `saltyalert-cancel` |

```javascript
// playwright example
await page.waitForSelector("#saltyalert-window");
await page.click("#saltyalert-confirm");
```

The same elements are exposed as functions: `getLayer()`, `getBackdrop()`, `getWindow()`, `getTitle()`, `getContent()`, `getButtons()`, `getConfirmButton()`, `getDenyButton()`, `getCancelButton()`. They return `undefined` when no dialog is open, and also when the element is not rendered: a button is `undefined` when it is not shown (`showConfirmButton: false`, etc), the title without `title` and the content without `html` / `text`.

`clickConfirm()`, `clickDeny()` and `clickCancel()` press the real button element. **They throw when the button is not shown**, so a test can never press a button which the user cannot press (sweetalert2's `clickConfirm()` silently does nothing instead). The dev build asserts it with a clear message; the prod build has no check, but pressing `undefined` still fails. If you want to close the dialog regardless of the buttons (timers, etc.), use `emitConfirm()`, `emitDeny()` and `emitCancel()`.

Run the bundled e2e checks with `npm run test:e2e` (needs `npm run install:browsers` first).

## Differences from sweetalert2

- **Return value**: `true` / `false` / `undefined` instead of an object (`{isConfirmed: true}`, ...).
- **Defaults**: `reverseButtons` is `true` (sweetalert2: `false`), `allowOutsideClick` is `false` (sweetalert2: `true`), `allowEscapeKey` is `false` (sweetalert2: `true`) and `focusConfirm` is `false` (sweetalert2: `true`).
- **Styling**: inline styles only, customized through `params.styleTable`. There is no stylesheet and no `customClass` support.
- **Always on, not a param**: `returnFocus` and `stopKeydownPropagation` are hard-coded (see [Focus and keyboard](#focus-and-keyboard)). Note that `stopKeydownPropagation` is stronger than in sweetalert2: a keydown is stopped even when the focus is outside the dialog, and Tab never leaves the dialog.
- **`emitId`** / **`preempt`**: saltyalert-only params, see [Targeting a dialog](#targeting-a-dialog-emitid) and [Preempting the queue](#preempting-the-queue).
- **Not implemented (yet)**: `focusDeny` / `focusCancel`, the arrow keys, and everything sweetalert2 has beyond this subset (icon, image, input, footer, timer, progress steps, toast, ...).
- **Dependencies**: [`@tir.jp/hob`](https://www.npmjs.com/package/@tir.jp/hob) for the DOM and [`@tir.jp/is-dev`](https://www.npmjs.com/package/@tir.jp/is-dev) for dev-only assertions (eliminated from the prod build), and it passes Google Closure Compiler ADVANCED mode.

## Development

```bash
npm run build            # build dist/ (do it after editing src/)
npm run lint             # oxlint
npm test                 # unit tests (node's built-in test runner)
npm run install:browsers # install chromium for playwright into tmp/browsers
npm run test:e2e         # e2e checks with playwright
```

`npm run build` writes two files:
`dist/saltyalert.min.mjs` is the **prod build** (`IS_DEV=false`), where every
`assert` / `assertOnlyValidParams2` of `@tir.jp/is-dev` is eliminated, and
`dist/saltyalert.mjs` is the **dev build** (`IS_DEV=true`), which keeps them.
A downstream bundler which bundles `src/` itself can define `IS_DEV=false` to
get the same elimination. The one `throw` which survives a prod build is the
rethrow in `openDialog()`, which carries a real failure of the host document
out to `fire()` as a rejection.

NB: use the prod build (or define `IS_DEV=false`) with Google Closure Compiler
ADVANCED: the dev-only key checks compare string key lists against mangled
property names, so property renaming would make them fail.

`dist/` is gitignored, so run `npm run build` before packing or publishing: the
`./min` and `./full` entry points point into it.

## Repository

https://github.com/ayamada/saltyalert

## License

[zlib License](LICENSE)

