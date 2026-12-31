import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const heard = {};
globalThis.miraKeyboard = { add: (name, run) => { heard[name] = run; return { remove() {} }; } };
const stubs = {
  react: "export const useRef = current => ({ current }); export const useEffect = run => { run(); };",
  "react-native": "export const Dimensions = { get: () => ({ height: 800 }) }; export const Platform = { OS: 'ios' }; export const Keyboard = { addListener: globalThis.miraKeyboard.add };",
};
registerHooks({ resolve: (name, context, next) => stubs[name]
  ? { url: `data:text/javascript,${encodeURIComponent(stubs[name])}`, shortCircuit: true } : next(name, context) });
const { inputStyle, useReveal } = await import("../client/keyboard.ts");
const wait = ms => new Promise(done => setTimeout(done, ms));

test("a growing field stays above the keyboard on every new line", async () => {
  const box = { y: 470, height: 42 };
  const moves = [];
  const hook = useReveal(by => { moves.push(by); box.y -= by; });
  hook.field.current = { measureInWindow: done => done(0, box.y, 300, box.height) };
  hook.onLayout();
  await wait(60);
  assert.deepEqual(moves, [], "nothing moves before the user types");

  hook.typing.current = true;
  heard.keyboardDidShow({ endCoordinates: { screenY: 500 } });
  await wait(340);
  assert.equal(box.y + box.height, 472);
  // Typed text can be slightly taller than the placeholder. That must not move the list.
  const before = moves.length;
  for (const height of [43, 44, 42]) {
    box.height = height;
    hook.onLayout();
    await wait(60);
  }
  assert.equal(moves.length, before);
  for (const height of [60, 78, 96, 114]) {
    box.height = height;
    hook.onLayout();
    await wait(480);
    assert.ok(box.y + box.height <= 492, `${height} stays above the keyboard`);
  }

  // The suggestion bar opens, then the keyboard closes.
  heard.keyboardDidChangeFrame({ endCoordinates: { screenY: 456 } });
  await wait(480);
  assert.equal(box.y + box.height, 428);
  heard.keyboardDidChangeFrame({ endCoordinates: { screenY: 800 } });
  hook.onLayout();
  await wait(60);
  assert.equal(box.y + box.height, 428);
});

test("a slightly taller first line fits the resting height of the field", () => {
  const style = inputStyle(true, true);
  for (const line of [17, 18, 20, 22]) assert.ok(style.paddingTop + line + style.paddingBottom <= style.minHeight);
});

test("a row that arrives while the list glides does not move it twice", async () => {
  const moves = [];
  let y = 600;
  const hook = useReveal(by => { moves.push(by); setTimeout(() => { y -= by; }, 250); });
  hook.field.current = { measureInWindow: done => done(0, y, 300, 42) };
  hook.typing.current = true;
  heard.keyboardDidShow({ endCoordinates: { screenY: 500 } });
  await wait(330);
  hook.onLayout();
  await wait(600);
  assert.equal(moves.length, 1);
  assert.equal(y + 42, 472);
});

test("mobile input rests at the same height as the toolbar buttons", () => {
  assert.equal(inputStyle(true, true).minHeight, 44);
  assert.equal(inputStyle(true, false).minHeight, 44);
  assert.equal(inputStyle(false, false).minHeight, 34);
});
