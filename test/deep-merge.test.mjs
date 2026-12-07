import assert from "node:assert/strict";
import { test } from "node:test";
import { deepMerge } from "../src/deep-merge.mjs";

test("merges nested objects without dropping the other keys", () => {
  const base = { windowDiv: { width: "50%", background: "#fff" }, contentDiv: { padding: "1rem" } };
  const result = deepMerge(base, { windowDiv: { background: "#f00" } });
  assert.deepEqual(result, {
    windowDiv: { width: "50%", background: "#f00" },
    contentDiv: { padding: "1rem" },
  });
});

test("merges deeply (3 levels or more)", () => {
  const result = deepMerge({ a: { b: { c: 1, d: 2 } } }, { a: { b: { d: 3, e: 4 } } });
  assert.deepEqual(result, { a: { b: { c: 1, d: 3, e: 4 } } });
});

test("adds keys which exist only in the override", () => {
  const result = deepMerge({ a: { x: 1 } }, { a: { y: 2 }, b: { z: 3 } });
  assert.deepEqual(result, { a: { x: 1, y: 2 }, b: { z: 3 } });
});

test("overwrites non-plain-object values as-is", () => {
  assert.deepEqual(deepMerge({ a: { x: 1 } }, { a: null }), { a: null });
  assert.deepEqual(deepMerge({ a: 1 }, { a: { x: 1 } }), { a: { x: 1 } });
  assert.deepEqual(deepMerge({ a: { x: 1 } }, { a: ["A"] }), { a: ["A"] });
});

test("does not mutate the given objects", () => {
  const base = { a: { x: 1 } };
  const override = { a: { y: 2 } };
  deepMerge(base, override);
  assert.deepEqual(base, { a: { x: 1 } });
  assert.deepEqual(override, { a: { y: 2 } });
});
