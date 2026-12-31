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

test("archive requires both a long drag and the final tenth of the pane", () => {
  for (const limit of [128, 192]) {
    const row = new RowGesture();
    row.start(40, 20, 1);
    row.move(341, 20, 1, limit);
    assert.equal(row.canArchive(380), false);
    row.move(342, 21, 1, limit);
    assert.equal(row.canArchive(380), true);
    row.move(320, 20, 1, limit);
    assert.equal(row.canArchive(380), false);
    assert.ok(row.finish());
    assert.equal(row.canArchive(380), false);
  }
});

test("starting near the right edge or moving exactly halfway cannot archive", () => {
  for (const start of [190, 300, 350]) {
    const row = new RowGesture();
    row.start(start, 20, 1);
    row.move(380, 20, 1);
    assert.equal(row.canArchive(380), false);
  }
});

test("cancel, second finger, diagonal, reverse and duplicate release disarm archive", () => {
  for (const stop of [r=>r.cancel(), r=>r.move(360,0,2), r=>r.move(360,240,1), r=>r.move(1,0,1), r=>r.finish()]) {
    const row = new RowGesture();
    row.start(20,0,1);
    row.move(360,0,1);
    assert.ok(row.canArchive(390));
    stop(row);
    assert.ok(!row.canArchive(390));
  }
});

test("tablet swipe uses the current pane, and cannot arm before layout", () => {
  const row = new RowGesture();
  row.start(45, 60, 1);
  row.move(287, 62, 1);
  assert.equal(row.canArchive(320), false);
  row.move(288, 62, 1);
  assert.equal(row.canArchive(320), true);
  assert.equal(row.canArchive(520), false);
  assert.equal(row.canArchive(0), false);
});
