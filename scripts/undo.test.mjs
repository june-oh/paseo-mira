import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
registerHooks({ resolve: (name, context, next) => name === "@getpaseo/client/node" ? { url: "data:text/javascript,export const createHostClient=()=>{}", shortCircuit: true } : next(name === "./host" ? "./host.ts" : name, context) });
const { undoer } = await import("../server/undo.ts");

function host({ seqs = [2, 9], item = { type: "user_message", text: "고쳐줘", messageId: "m9" }, start = 0, flags = { supportsRewindConversation: true, supportsRewindBoth: true }, reply = { ok: true }, closed = false } = {}) {
  const log = [];
  const client = {
    connect: async () => {}, close: async () => { log.push("close"); },
    listAgentTimelinePrompts: async () => ({ epoch: "e", prompts: seqs.map(seq => ({ seq })) }),
    fetchAgentTimeline: async (_id, { cursor }) => { log.push(cursor.seq); return { entries: [{ item }], activeSegmentStartSeq: start, agent: closed ? { status: "closed", capabilities: {} } : { status: "running", capabilities: flags } }; },
    refreshAgent: async (id) => { log.push("load:" + id); closed = false; },
    rewindAgent: async (_id, message, mode) => { log.push(message + ":" + mode); if (reply instanceof Error) throw reply; return reply; }
  };
  return { log, undo: undoer(() => client), item };
}
test("The newest message is the one to undo", async () => {
  const h = host();
  assert.deepEqual(await h.undo.peek("a"), { messageId: "m9", text: "고쳐줘", images: 0, later: 0, running: true, modes: ["conversation", "both"] });
  assert.deepEqual(h.log, [10, "close"]);
});
test("Nothing to undo without a message, a capability, or after a provider change", async () => {
  assert.equal(await host({ seqs: [] }).undo.peek("a"), null);
  assert.equal(await host({ flags: {} }).undo.peek("a"), null);
  assert.equal(await host({ start: 9 }).undo.peek("a"), null);
});
test("A chat that the host has not loaded is loaded first", async () => {
  const h = host({ closed: true });
  assert.deepEqual((await h.undo.peek("a")).modes, ["conversation", "both"]);
  assert.deepEqual(h.log, [10, "load:a", 10, "close"]);
});
test("A newer message stops the undo", async () => {
  const h = host();
  assert.equal((await h.undo.run("a", "m2", "conversation")).result, "changed");
  assert.ok(!h.log.some(entry => String(entry).includes(":")));
});
test("Undo reports success and failure", async () => {
  assert.equal((await host().undo.run("a", "m9", "both")).result, "done");
  assert.deepEqual(await host({ reply: new Error("no") }).undo.run("a", "m9", "both"), { result: "failed", error: "no" });
  const h = host();
  const both = await Promise.all([h.undo.run("a", "m9", "both"), h.undo.run("a", "m9", "both")]);
  assert.deepEqual(both.map(x => x.result), ["done", "failed"]);
});
test("An older message says how many later ones go with it", async () => {
  const h = host();
  assert.equal((await h.undo.peek("a", 2)).later, 1);
  assert.equal(await h.undo.peek("a", 5), null);
  // One more message came after the user looked.
  assert.equal((await host({ seqs: [2, 9, 12] }).undo.run("a", "m9", "conversation", 1, 2)).result, "changed");
  assert.equal((await h.undo.run("a", "m9", "conversation", 1, 2)).result, "done");
});
