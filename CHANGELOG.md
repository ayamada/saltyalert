# CHANGELOG

## 0.7.20261207

- Resolve the runtime document/window from the built DOM nodes instead of the global `window` / `document` (only `Hob.build()` needs `globalThis.document`)
- Add jsdom-based unit tests (`test/dialog.test.mjs`) and a "Unit testing in Node" section to README.md
- Add jsdom to devDependencies
- Update README.md
- Bump up version of dependencies
- Open https://github.com/ayamada/saltyalert as public repository

## 0.6.20260927

- Change minWidth of windowDiv from `32em` to `min(32rem, 100%)`

## 0.5.20260925

- Update README.md
- Add `mock-html/` to "files" in `package.json`
- Bump up version of dependencies

## 0.5.20260918

- Implement many features
- Provide `dist/*.map` files
- Refine layout
- Improve many tests
- Refactor
- Update some documents
- Add `mock-html/` for demo and test on browser

