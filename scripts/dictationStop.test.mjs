import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../client/dictate.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function setup(text, error, live) {
  const listeners = new Set(), failures = [];
  let draft = "draft", phase = "idle", sink;
  const notify = () => [...listeners].forEach(cb => cb());
  const other = {
    getState: () => ({ phase, error }),
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async start(target) { sink = target; phase = "listening"; notify(); },
    async stop() { if (text) sink.insertText(" " + text); phase = "idle"; notify(); },
  };
  const modules = {
    react: { useEffect() {}, useRef: current => ({ current }), useState: value => [value, () => {}] },
    "react-native": { Platform: { OS: live ? "web" : "android" }, Animated: { Value: class { setValue() {} } } },
    "@getpaseo/plugin/client": { useRpc: rpc => rpc },
    "../shared/dictate": { dictateEnd: async () => { if (error) throw Error(error); return { text }; } },
    "./microphone": { hasMicrophone: () => true, listen: async () => async () => {}, NoSpeech: class extends Error {} },
  };
  const api = {};
  new Function("exports", "require", "globalThis", js)(api, key => modules[key], { [Symbol.for("june-oh.live-dictation")]: other });
  const voice = api.useDictation({ read: () => draft, write: value => { draft = value; }, fail: err => failures.push(err) });
  return { voice, failures, listeners, read: () => draft };
}

for (const live of [true, false]) {
  test((live ? "Live" : "Paseo") + " dictation blocks submission after silence or failure and includes final words on success", async () => {
    for (const [text, error, ok] of [["", "failed", false], ["", null, false], ["last words", null, true]]) {
      const { voice, read, failures, listeners } = setup(text, error, live);
      await voice.start();
      assert.equal(await voice.stop(), ok);
      assert.equal(read(), ok ? "draft last words" : "draft");
      assert.equal(failures.length, ok ? 0 : 1);
      assert.equal(listeners.size, 0);
      assert.equal(await voice.stop(), false);
    }
  });
}
