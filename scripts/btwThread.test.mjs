import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../client/btw.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;

// Drive the input, New chat and the callbacks from the answer rows without a live host.
function box() {
  const state = [];
  let index;
  const jsx = (type, props) => ({ type, ...props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useEffect() {}, useCallback: fn => fn,
      useRef(value) { return state[index++] ??= { current: value }; },
      useState(value) {
        const i = index++;
        if (!(i in state)) state[i] = value;
        return [state[i], next => { state[i] = typeof next === "function" ? next(state[i]) : next; }];
      }
    },
    "react-native": { Animated: { Value: class {} }, useWindowDimensions: () => ({height:800}) },
    "@getpaseo/plugin/client/ui": { useToast() {}, TextInput:"input" },
    "@getpaseo/plugin/client": { useRpc() {}, useSettings: () => ({}) },
    "./asked": { Question:"row" }, "../shared/classify": {}, "./microphone": {},
    "./keyboard": { useReveal: () => ({}), inputStyle: () => ({}) },
    "./dictate": { useDictation: () => ({ phase:"idle" }) },
    "./i18n": { useLabels: () => ({ t: key => key }) }
  };
  const exports = {};
  new Function("exports", "require", js)(exports, name => modules[name]);
  function render() {
    index = 0;
    const result = {rows:[]};
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== "object") return;
      if (node.type === "row") result.rows.push(node);
      if (node.type === "input") result.field = node;
      if (node.accessibilityLabel === "newChat") result.reset = node.onPress;
      visit(node.children);
    }
    visit(exports.Btw({ theme:{colors:{}}, phone:true }));
    return result;
  }
  return { render, send(text) {
    render().field.onChangeText(text);
    render().field.onSubmitEditing();
    return render().rows.at(-1);
  }};
}
test("ordinary follow-ups stay in the same chat until New chat", () => {
  const { render, send } = box();
  const first = send("one");
  first.linked(first.item.key, "a");
  assert.equal(send("two").item.follow,"a");
  assert.equal(send("three").item.follow,"a");
  render().reset();
  assert.equal(send("four").item.follow,null);
});
test("late chat creation cannot override New chat or a manually selected answer", () => {
  const { render, send } = box();
  const first = send("one");
  render().reset();
  first.linked(first.item.key,"a");
  const second = send("two");
  assert.equal(second.item.follow,null);
  first.goOn(first.item.key);
  second.linked(second.item.key,"b");
  const third = send("three");
  assert.equal(third.item.follow,"a");
  third.drop(third.item.key);
  assert.equal(send("four").item.follow,null);
});
