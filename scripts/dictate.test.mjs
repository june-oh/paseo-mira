import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
// The installed host client is not needed here: each test brings its own.
registerHooks({ resolve: (name, context, next) => name === "@getpaseo/client/node" ? { url: "data:text/javascript,export const createHostClient=()=>{}", shortCircuit: true } : next(name === "./host" ? "./host.ts" : name, context) });
const { dictation } = await import("../server/dictate.ts");

function host(refuse) {
  const log = [];
  return { log, connect: () => ({
    connect: async () => { log.push("connect"); },
    startDictationStream: async (_id, format) => { if (refuse) throw new Error("no speech model"); log.push(format); },
    sendDictationStreamChunk: (_id, seq, audio) => log.push(seq + audio),
    finishDictationStream: async (_id, last) => ({ text: " 안녕 " + last }),
    cancelDictationStream: () => log.push("cancel"),
    close: async () => { log.push("close"); }
  }) };
}
test("Speech reaches the host in order and comes back as text", async () => {
  const h = host(), d = dictation(h.connect);
  await d.push("talk-0001", 0, "a"); await d.push("talk-0001", 1, "b");
  assert.equal(await d.end("talk-0001", 1, true), "안녕 1");
  assert.deepEqual(h.log, ["connect", "audio/pcm;rate=16000;bits=16", "0a", "1b", "close"]);
  await assert.rejects(d.push("talk-0001", 2, "c"), /ended/);
});
test("A cancelled recording is thrown away", async () => {
  const h = host(), d = dictation(h.connect);
  await d.push("talk-0002", 0, "a");
  assert.equal(await d.end("talk-0002", 0, false), "");
  assert.deepEqual(h.log.slice(-2), ["cancel", "close"]);
});
test("A host without speech recognition reports it and leaves nothing open", async () => {
  const h = host(true), d = dictation(h.connect);
  await assert.rejects(d.push("talk-0003", 0, "a"), /no speech model/);
  assert.equal(h.log.at(-1), "close");
  assert.equal(await d.end("talk-0003", 0, true), "");
});

test("cancel during host connection cannot start a recording after cleanup", async () => {
  const pending = Promise.withResolvers();
  const log = [];
  const d = dictation(() => ({
    connect: () => pending.promise,
    startDictationStream: () => log.push("start"),
    sendDictationStreamChunk: () => log.push("chunk"),
    cancelDictationStream: () => log.push("cancel"),
    close: () => log.push("close"),
  }));
  const push = d.push("talk-0004", 0, "a");
  await d.end("talk-0004", 0, false);
  pending.resolve();
  await push;
  assert.deepEqual(log, ["cancel", "close"]);
});
