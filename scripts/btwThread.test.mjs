import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../client/btw.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;

// Drive the input, New chat and the callbacks from the answer rows without a live host.
function box(pad = false, voice = { phase:"idle" }) {
  const state = [];
  const typing = {current:false};
  const focused = [];
  let escape;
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
    "@getpaseo/plugin/client": {
      useRpc() {}, useSettings: () => ({}),
      useActionScope: name => name,
      useActionHandler(name, handler, {scope}) {
        if (scope === "quick-input" && name === "return-chat") escape = handler;
      },
      useComposers: ({agentId}) => [{focus: async () => { focused.push(agentId); }}],
    },
    "./quickResults": { QuickResults:"matches" }, "./asked": { Question:"row" }, "../shared/classify": {}, "./microphone": {},
    "./keyboard": { useReveal: () => ({typing, reveal() {}}), inputStyle: () => ({}) },
    "./dictate": { useDictation: () => voice },
    "./i18n": { useLabels: () => ({ t: key => key }) }
  };
  const exports = {};
  new Function("exports", "require", js)(exports, name => modules[name]);
  function render() {
    index = 0;
    escape = undefined;
    const result = {rows:[]};
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== "object") return;
      if (node.type?.name === "ReturnKey") node.type(node);
      if (node.type?.name === "PadEnter") result.hardware = node.run;
      if (node.testID === "mira-btw-cancel") result.cancel = node.onPress;
      if (node.testID === "mira-btw-send") result.submit = node.onPress;
      if (node.accessibilityLabel === "clear") result.clear = node.onPress;
      if (node.type === "row") result.rows.push(node);
      if (node.type === "matches") result.hits = node;
      if (node.type === "input") result.field = node;
      if (node.accessibilityLabel === "newChat") result.reset = node.onPress;
      visit(node.children);
    }
    visit(exports.Btw({ pad, chatId:"current", theme:{colors:{}}, phone:true, openWorkspace: () => {}, openAgent: () => {} }));
    return {...result, escape, focused};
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

test("typing and opening a search hit never sends a question", () => {
  const {render} = box();
  for (const pick of ["openWorkspace", "openAgent"]) {
    render().field.onChangeText("Night");
    assert.equal(render().hits.text, "Night");
    render().hits[pick]({});
    assert.equal(render().field.value, "");
    assert.equal(render().hits, undefined);
    assert.equal(render().rows.length, 0);
  }
});

test("Escape leaves Mira only while focused, keeps unsent text and never submits", () => {
  const {render} = box();
  assert.equal(render().escape, undefined);
  render().field.onFocus();
  render().field.onChangeText("Night");
  const active = render();
  assert.equal(active.hits.text, "Night");
  active.escape();
  assert.deepEqual(active.focused, ["current"]);
  assert.equal(render().field.value, "Night");
  assert.equal(render().hits, undefined);
  assert.equal(render().rows.length, 0);
  render().field.onBlur();
  assert.equal(render().escape, undefined);
  render().field.onFocus();
  assert.equal(render().hits.text, "Night");
});

test("tablet clears long drafts to one line immediately without blur", () => {
  const {render}=box(true);
  render().field.onFocus();
  render().field.onChangeText("긴 글에서 지우기를 눌러도 포커스 유지");
  assert.equal(render().field.style.maxHeight,110);
  render().clear();
  assert.equal(render().field.value,"");
  assert.equal(render().field.style.height,44);
  assert.ok(render().hardware);
});

test("tablet hardware and native Enter submit only once, fallback works alone", async () => {
  const {render}=box(true);
  render().field.onFocus();
  render().field.onChangeText("one");
  render().hardware();
  render().field.onSubmitEditing();
  await new Promise(resolve=>setTimeout(resolve,120));
  assert.equal(render().rows.length,1);
  const first=render().rows[0];
  first.linked(first.item.key,"same");
  render().field.onChangeText("a longer second question");
  render().hardware();
  await new Promise(resolve=>setTimeout(resolve,120));
  assert.equal(render().rows.length,2);
  assert.equal(render().rows[1].item.follow,"same");
});

test("cancelling a pending voice submission preserves the draft and releases Return", async () => {
  const gate = Promise.withResolvers();
  const voice = {
    phase: "listening", available: true, level: {interpolate() { return 1; }},
    stop() { voice.phase = "finishing"; return gate.promise; },
    cancel() { voice.phase = "idle"; gate.resolve(false); },
  };
  const {render} = box(true, voice);
  render().field.onFocus();
  render().field.onChangeText("draft");
  render().submit();
  assert.equal(voice.phase, "finishing");
  render().hardware();
  render().cancel();
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(render().rows.length, 0);
  assert.equal(render().field.value, "draft");
  render().submit();
  assert.equal(render().rows.length, 1);
});
