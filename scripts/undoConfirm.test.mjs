import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../client/undo.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;

function sheet() {
  const calls = [], state = [], effects = [];
  let index, enable, closed = false;
  const data = { messageId: "m", later: 1, modes: ["conversation", "both"], text: "example" };
  const jsx = (type, props) => ({type, ...props});
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useRef(value) { return state[index++] ??= { current: value }; },
      useState(value) {
        const i = index++;
        if (!(i in state)) state[i] = value;
        return [state[i], next => { state[i] = next; }];
      },
      useEffect(fn, deps) {
        const i = index++;
        if (!state[i] || deps.some((v,j) => v !== state[i][j])) effects.push(fn);
        state[i] = deps;
      }
    },
    "react-native": { Pressable: "button", Text: "text", View: "view" },
    "@getpaseo/plugin/client/ui": { useToast: () => ({ show() {} }) },
    "@getpaseo/plugin/client": { useComposers: () => [], useAgent: () => false,
      useRpc: () => async request => { calls.push(request); return { result: "done" }; } },
    "@tanstack/react-query": { useQuery: () => ({ data }) },
    "../shared/undo": {}, "./i18n": { useLabels: () => ({ t: key => key }) }
  };
  const exports = {};
  new Function("exports", "require", "setTimeout", js)(exports, name => modules[name], fn => { enable = fn; });
  function render() {
    index = 0;
    const tree = exports.UndoSheet({ agentId: "a", host: { id: "h" }, theme: { colors: {} }, close: () => { closed = true; } });
    effects.splice(0).forEach(fn => fn());
    const buttons = {};
    function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      if (node.type === "button") buttons[[node.children].flat().at(-1).children] = node;
      walk(node.children);
    }
    walk(tree);
    return buttons;
  }
  return { render, calls, data, enable: () => enable(), closed: () => closed };
}

for (const [button, mode] of [["undoChat","conversation"], ["undoBoth","both"]]) {
  test(button + " requires separate confirmation and allows cancellation", () => {
    const s = sheet();
    s.render()[button].onPress();
    const confirm = s.render();
    assert.equal(confirm.undo.disabled, true);
    confirm.undo.onPress();
    confirm.cancel.onPress();
    assert.equal(s.closed(), true);
    assert.deepEqual(s.calls, []);
  });
  test(button + " sends only one confirmed request", () => {
    const s = sheet();
    s.render()[button].onPress();
    s.render();
    s.enable();
    const confirm = s.render().undo;
    assert.ok(!confirm.disabled);
    confirm.onPress();
    confirm.onPress();
    assert.deepEqual(s.calls.map(x => x.mode), [mode]);
  });
}
test("new messages invalidate the confirmation", () => {
  const s = sheet();
  s.render().undoBoth.onPress();
  s.render();
  s.enable();
  s.data.later++;
  assert.equal(s.render().undo, undefined);
  assert.deepEqual(s.calls, []);
});
