import { test } from "node:test";
import assert from "node:assert/strict";
import { RowGesture } from "../client/rowGesture.ts";

test("right swipe opens once and suppresses navigation until the next tap", () => {
  const row = new RowGesture();
  row.start(20, 70, 1);
  row.move(80, 75, 1);
  assert.equal(row.finish(), true);
  assert.equal(row.finish(), false);
  assert.equal(row.canPress, false);
  row.start(30, 35, 1);
  row.move(32, 32, 1);
  assert.equal(row.finish(), false);
  assert.equal(row.canPress, true);
});

test("scroll, drawer close, diagonal, short and multi-touch gestures never open a menu", () => {
  for (const [x,y,n] of [[1,75,1],[-70,1,1],[50,48,1],[35,0,1],[75,0,2]]) {
    const row = new RowGesture();
    row.start(0,0,1);
    row.move(x,y,n);
    assert.equal(row.hold(), false);
    assert.equal(row.finish(), false);
    assert.equal(row.canPress, false);
  }
});

test("a hold opens the menu but a cancelled or reversed swipe does not", () => {
  const row = new RowGesture();
  row.start(0,0,1);
  assert.ok(row.hold());
  assert.equal(row.canPress,false);
  for (const stop of [()=>row.cancel(),()=>row.move(0,0,1)]) {
    row.start(0,0,1);
    row.move(78,0,1);
    stop();
    assert.equal(row.finish(),false);
  }
});

test("the tray follows horizontal movement, caps at three actions and resets", () => {
  const row = new RowGesture();
  row.start(40, 80, 1);
  row.move(73, 84, 1);
  assert.equal(row.distance, 33);
  row.move(350, 84, 1);
  assert.equal(row.distance, 132);
  row.move(61, 80, 1);
  assert.equal(row.finish(), false);
  assert.equal(row.distance, 0);
});

test("workspace tray has a fourth button without widening chat trays", () => {
  for (const row of [new RowGesture(), new RowGesture(RowGesture.workspaceLimit)]) {
    row.start(0, 20, 1);
    row.move(300, 21, 1);
    assert.equal(row.distance, row.limit);
    assert.equal(row.finish(), true);
  }
  assert.equal(RowGesture.workspaceLimit, 176);
  assert.equal(RowGesture.limit, 132);
});
