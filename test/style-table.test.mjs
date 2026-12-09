// NB: pure checks of params.styleTable (no dom). the dom side of null is in
//     test/dialog.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fallbackStyleTable } from "../src/default-style.mjs";
import { parseParams } from "../src/params.mjs";

// NB: the procedure of "Replacing all styles" in README.md. keep them in sync.
const clearOf = (style) => Object.fromEntries(Object.keys(style).map((prop) => [prop, null]));
const replaceAllStyles = (mine) => Object.fromEntries(
  Object.entries(fallbackStyleTable).map(([element, style]) => [element, { ...clearOf(style), ...mine[element] }]),
);

test("null removes one default style and keeps the other defaults", () => {
  const { styleTable } = parseParams({ styleTable: { windowDiv: { position: null } } });
  assert.equal(styleTable.windowDiv.position, null);
  assert.equal(styleTable.windowDiv.width, fallbackStyleTable.windowDiv.width);
});

test("replacing all styles leaves no default value behind", () => {
  const mine = { windowDiv: { position: "absolute", width: "20em" }, buttonConfirm: { color: "#000" } };
  const { styleTable } = parseParams({ styleTable: replaceAllStyles(mine) });
  for (const [element, style] of Object.entries(fallbackStyleTable)) {
    for (const prop of Object.keys(style)) {
      assert.equal(styleTable[element][prop], mine[element]?.[prop] ?? null, `${element}.${prop}`);
    }
  }
});

test("replacing one element leaves the other elements at their defaults", () => {
  const mine = { windowDiv: { position: "absolute", width: "20em" } };
  const { styleTable } = parseParams({ styleTable: { windowDiv: { ...clearOf(fallbackStyleTable.windowDiv), ...mine.windowDiv } } });
  assert.deepEqual(styleTable.windowDiv, { ...clearOf(fallbackStyleTable.windowDiv), ...mine.windowDiv });
  assert.equal(styleTable.layerDiv.position, fallbackStyleTable.layerDiv.position);
});

test("fallbackStyleTable is frozen two levels deep", () => {
  assert.throws(() => { fallbackStyleTable.windowDiv.width = "1px" }, TypeError);
  assert.throws(() => { fallbackStyleTable.newElement = {} }, TypeError);
});

// NB: the returned shape is built with rest, so the keys without a default
//     travel untouched. unknown keys are checked in the dev build, which is
//     the precondition for the prod build (where rest keeps them).
test("parseParams carries the keys without defaults and rejects unknown ones", () => {
  const { html, text, title, emitId, preempt } = parseParams({
    html: "x", text: "y", title: "z", emitId: "a", preempt: true,
  });
  assert.deepEqual([html, text, title, emitId, preempt], ["x", "y", "z", "a", true]);
  assert.throws(() => parseParams({ nope: 1 }), /found invalid parameters/);
});

// NB: dev-only assertion of @tir.jp/is-dev (removed from the prod build).
test("styleTable must be a plain object", () => {
  assert.throws(() => parseParams({ styleTable: null }), /params.styleTable must be a plain object/);
  assert.throws(() => parseParams({ styleTable: [] }), /params.styleTable must be a plain object/);
});
