import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../client/dictate.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function setup(text, error, live, blocked = '') {
  const listeners = new Set(), failures = [];
  let draft = "draft", phase = "idle", sink, current = "idle", cancels = 0;
  const gate = Promise.withResolvers();
  let closeCount = 0;
  const notify = () => [...listeners].forEach(cb => cb());
  const other = {
    getState: () => ({ phase, error }),
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    cancel() { cancels++; phase = "idle"; notify(); },
    async start(target) { sink = target; phase = "loading"; notify();
      if (blocked === 'starting') await gate.promise; phase = "listening"; notify(); },
    async stop() { phase = "finishing"; notify();
      if (blocked === 'finishing') await gate.promise;
      if (text) sink.insertText(" " + text); phase = "idle"; notify(); },
  };
  const modules = {
    react: { useEffect() {}, useRef: current => ({ current }), useState: value => [value, next => { current = next; }] },
    "react-native": { Platform: { OS: live ? "web" : "android" }, Animated: { Value: class { setValue() {} } } },
    "@getpaseo/plugin/client": { useRpc: rpc => rpc },
    "../shared/dictate": { dictateEnd: async ({keep}) => {
      if (!keep) { cancels++; return {text:""}; }
      if (blocked === 'finishing') await gate.promise;
      if (error) throw Error(error); return { text }; } },
    "./microphone": { hasMicrophone: () => true, listen: async () => {
      if (blocked === 'starting') await gate.promise;
      return async () => { closeCount++; };
    }, NoSpeech: class extends Error {} },
  };
  const api = {};
  new Function("exports", "require", "globalThis", js)(api, key => modules[key], { [Symbol.for("june-oh.live-dictation")]: other });
  const voice = api.useDictation({ read: () => draft, write: value => { draft = value; }, fail: err => failures.push(err) });
  return { voice, failures, listeners, read: () => draft, gate, current: () => current, cancels: () => cancels, closed: () => closeCount };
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

for (const live of [true, false]) {
  const name = live ? "Live" : "Paseo";
  for (const stage of ["starting", "listening", "finishing"]) {
    test(name + " cancel during " + stage + " preserves draft and ignores late speech", async () => {
      const h = setup("late", null, live, stage);
      const start = h.voice.start();
      if (stage !== "starting") await start;
      const send = stage === "finishing" ? h.voice.stop() : null;
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(h.current(), stage);
      h.voice.cancel();
      assert.equal(h.current(), "idle");
      if (send) assert.equal(await send, false);
      assert.equal(await h.voice.stop(), false);
      h.gate.resolve();
      await start;
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(h.current(), "idle");
      assert.equal(h.read(), "draft");
      assert.equal(h.listeners.size, 0);
      assert.equal(live ? h.cancels() : h.closed(), 1);
      assert.deepEqual(h.failures, []);
    });
  }

  test(name + " releases a stuck finish without waiting for the server", async t => {
    t.mock.timers.enable({apis:["setTimeout"]});
    const h = setup("late", null, live, "finishing");
    await h.voice.start();
    const send = h.voice.stop();
    await new Promise(resolve => setImmediate(resolve));
    t.mock.timers.tick(15001);
    assert.equal(await send, false);
    assert.equal(h.current(), "idle");
    assert.equal(h.failures.length, 1);
    if (live) assert.equal(h.cancels(), 1);
    h.gate.resolve();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.read(), "draft");
  });
}
