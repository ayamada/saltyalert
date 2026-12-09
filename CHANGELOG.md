# CHANGELOG

## 0.8.20261210

### Attention

- The default entry (`.`, `main`, `module`) is now the unbundled source `src/index.mjs`. `./min` and `./full` still serve the prebuilt `dist/` files. Importing the source needs Node `^20.19.0 || >=22.12.0` (JSON import attributes, see `engines`).
- Unknown params are rejected only in dev builds, with `Error: found invalid parameters` (0.7 rejected them in every build as `found unknown keys: ...`). The prod build (`/min`) does not check them.
- The default styles look different (see "Changed").

### Added

- `Sal.fallbackStyleTable` (frozen two levels deep), so that all styles can be replaced: see "Replacing all styles" in README.md.
- `params.preempt`: a `fire()` with `preempt: true` is shown first and suspends the dialog shown now (without resolving it), which is shown again afterwards. See "Preempting the queue" in README.md.

### Changed

- Default styles: refreshed look (slate text, a translucent backdrop with a 2px blur, a gradient window, a bold title, colored buttons with shadows). A decorative frame is added to the window.
- `html` arrays: the first item decides whether the array is a Hiccup array or a `Node[]`. A plain list of strings is not text. See "`html` arrays" in README.md.
- Dev-only assertions from `@tir.jp/is-dev` replace the internal throws: `params.styleTable` must be a plain object, `params.emitId` must be a string, and a bad `params.html` is caught. The prod build has none of them.
- An `emit*()` call with a non-string `emitId` no longer throws: it matches nothing and returns `false`.
- `Sal.version` is read from `package.json` in all three entries (it was a bundler define).
- `dist/` is built with rolldown: `saltyalert.min.mjs` with `IS_DEV=false`, `saltyalert.mjs` with `IS_DEV=true`.

### Fixed

- `cleanup` removes the overlay even when the document has no `defaultView`, so that a dialog cannot leave an overlay behind after a failure.
- An `emit*()` for a queued dialog whose result was already reserved now returns `false` instead of `true` (the first result is kept).

### Internal

- Refactoring: helpers extracted from `openDialog()`, `parseParams()` builds its result with rest, `activeEmit` is renamed `activeClose`, the click and touchend handlers share one registration, `validParamsKeys` is shared, and the rolldown config lives in `scripts/rolldown.mjs`.
- Tests: `test/style-table.test.mjs`, `test/is-dev.test.mjs` (dev/prod elimination), and the dialog tests for preempt and emits.
- Dependencies: `@tir.jp/is-dev` added to `dependencies`, `rolldown` added to `devDependencies`, and some dependencies bumped.

## 0.7.20261207

- Make dialogs testable in Node with jsdom: the document is resolved from the built nodes instead of the global `window` / `document` (see "Unit testing in Node" in README.md)

## 0.6.20260927

- Change the minimum width of the window to `min(32rem, 100%)`

## 0.5.20260918 / 0.5.20260925

The first public releases. They provide:

- A dialog with a title, `html` / `text` (line feeds kept), up to three buttons (confirm / deny / cancel) with their labels, and `reverseButtons`
- A queue: `fire()` calls are shown one at a time, in order
- `allowOutsideClick`, `allowEscapeKey` and `focusConfirm`
- Focus and keyboard: initial focus, a Tab focus trap, Enter / Space, stopped keydown propagation, focus returned after close, and IME composition ignored
- `styleTable`, deep-merged with the built-in styles
- `emitId` with `emitResult()` / `emitConfirm()` / `emitDeny()` / `emitCancel()`
- `clickConfirm()` / `clickDeny()` / `clickCancel()` and the `get*()` accessors, with fixed element ids for e2e tests
- `Sal.version`, `dist/` with source maps, and `mock-html/` in the package
