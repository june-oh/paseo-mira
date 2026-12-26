import { test } from "node:test";
import assert from "node:assert/strict";
import { inOrder, move } from "../shared/pins.ts";
const ids = list => list.map(item => item.id).join("");
const pins = [..."abcd"].map(id => ({ id }));

test("Pinned workspaces keep the chosen order, and new ones go to the end", () => {
  assert.equal(ids(inOrder(pins, ["c", "gone", "a"])), "cabd");
  assert.equal(ids(inOrder(pins, [])), "abcd");
  assert.equal(ids(pins), "abcd");
});
test("A row moves up, down and to the top", () => {
  assert.equal(move([..."abcd"], 2, 1).join(""), "acbd");
  assert.equal(move([..."abcd"], 0, 1).join(""), "bacd");
  assert.equal(move([..."abcd"], 3, 0).join(""), "dabc");
});
