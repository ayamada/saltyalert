import { rolldown } from 'rolldown';


// NB: the one rolldown config of dist/ and of test/is-dev.test.mjs, so the
//     prod build which the test inspects is the shipped one by construction.
// NB: the minified file is the prod build: IS_DEV=false lets rolldown remove
//     every assert / assertOnlyValidParams2 of @tir.jp/is-dev (and their args).
//     the full file is the dev build and keeps the assertions.
// NB: rolldown's built-in JSON module type tree-shakes the package.json import
//     in src/index.mjs down to the version string, so no package metadata is
//     embedded in the prebuilt files. esbuild would inline the whole object.
// NB: @tir.jp/hob stays external (bare import); @tir.jp/is-dev is inlined.
export const createBundle = (isDev, input = 'src/index.mjs') => rolldown({
  input,
  external: ['@tir.jp/hob'],
  transform: {define: {IS_DEV: String(isDev)}},
});
