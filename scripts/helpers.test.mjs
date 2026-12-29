import assert from "node:assert/strict";
import test from "node:test";
import { helperTracker } from "../server/helpers.ts";
import { activityOf } from "../client/activity.ts";

const now = Date.parse("2026-12-23T00:10:00Z");
const upsert = (id, status) => ({ kind: "upsert", subagent: { id, parentAgentId: "chat", status } });
const output = (id, timestamp) => ({ kind: "timeline", parentAgentId: "chat", subagentId: id, timestamp });

test("a chat stays listed until its last helper ends", () => {
  const t = helperTracker(() => now);
  assert.equal(t.update(upsert("a", "running")), true);
  assert.equal(t.update(upsert("b", "running")), false);
  assert.equal(t.update(upsert("a", "completed")), false);
  assert.deepEqual(t.snapshot(), ["chat"]);
  assert.equal(t.update(upsert("b", "failed")), true);
  assert.deepEqual(t.snapshot(), []);
});
test("output shows a helper that started before Mira", () => {
  const t = helperTracker(() => now);
  assert.equal(t.update(output("a", "2026-12-23T00:09:50Z")), true);
  assert.equal(t.update(upsert("a", "completed")), true);
});
test("old history and late output of an ended helper do not count", () => {
  const t = helperTracker(() => now);
  assert.equal(t.update(output("a", "2026-12-22T00:00:00Z")), false);
  t.update(upsert("b", "completed"));
  assert.equal(t.update(output("b", "2026-12-23T00:09:59Z")), false);
  assert.deepEqual(t.snapshot(), []);
});
test("removing a helper and reconnecting clear it", () => {
  const t = helperTracker(() => now);
  t.update(upsert("a", "running"));
  assert.equal(t.update({ kind: "remove", parentAgentId: "chat", subagentId: "a" }), true);
  t.update(upsert("a", "running"));
  assert.equal(t.reset(), true);
  assert.deepEqual(t.snapshot(), []);
});
test("helpers make an idle or finished chat Background, below anything that needs you", () => {
  const agent = { background: false, parentAgentId: null, status: "idle", requiresAttention: true, attentionReason: "finished", backgroundWork: { count: 0 } };
  assert.equal(activityOf(agent, "helpers"), "waiting");
  assert.equal(activityOf({ ...agent, status: "running" }, "helpers"), "running");
  assert.equal(activityOf({ ...agent, attentionReason: "permission" }, "helpers"), "permission");
  assert.equal(activityOf(agent), "finished");
});

import { waitingTracker } from "../server/helpers.ts";

test("BTW uses the normal running, waiting, finished and checked states", () => {
  const agent = {status:"idle", labels:{mira:"btw"}, requiresAttention:true, attentionReason:"finished", backgroundWork:{count:0}};
  const waits = waitingTracker();
  const status = () => activityOf(agent, waits.snapshot([]).waiting.includes("side") ? "helpers" : undefined);
  assert.equal(waits.update("side", 1), true);
  assert.equal(status(), "waiting");
  assert.equal(activityOf({...agent, status:"running"}, "helpers"), "running");
  assert.equal(activityOf(agent, "permission"), "permission");
  assert.equal(waits.update("side", 2), false);
  assert.equal(waits.update("side", 0), true);
  assert.equal(status(), "finished");
  assert.equal(activityOf(agent, "seen"), null);
  assert.equal(activityOf({...agent, backgroundWork:{count:1}}), "waiting");
  assert.equal(activityOf({...agent, requiresAttention:false}), null);
});

test("waitingOn survives a helper reset and zero suppresses stale events on modern hosts", () => {
  const waits = waitingTracker();
  waits.update("a", 1);
  waits.update("b", 0);
  assert.deepEqual(waits.snapshot(["a","b","legacy"]), {waiting:["a"], helping:["legacy"]});
  assert.deepEqual(waits.snapshot([]), {waiting:["a"], helping:[]});
  assert.equal(waits.update("a", null), true);
  assert.deepEqual(waits.snapshot([]), {waiting:[], helping:[]});
});
