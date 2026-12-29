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

test("the tray follows horizontal movement, caps at its width and resets", () => {
  const row = new RowGesture();
  row.start(40, 80, 1);
  row.move(73, 84, 1);
  assert.equal(row.distance, 33);
  row.move(350, 84, 1);
  assert.equal(row.distance, RowGesture.limit);
  row.move(61, 80, 1);
  assert.equal(row.finish(), false);
  assert.equal(row.distance, 0);
});

test("the tray holds two buttons", () => {
  const row = new RowGesture();
  row.start(0, 20, 1);
  row.move(300, 21, 1);
  assert.equal(row.distance, 2 * RowGesture.button);
  assert.equal(row.finish(), true);
});

test("a pinned tray reveals three buttons without changing ordinary rows", () => {
  const row = new RowGesture();
  row.start(0, 0, 1);
  row.move(240, 0, 1, 3 * RowGesture.button);
  assert.equal(row.distance, 3 * RowGesture.button);
  assert.equal(row.finish(), true);
  row.start(0, 0, 1);
  row.move(240, 0, 1);
  assert.equal(row.distance, 2 * RowGesture.button);
});
