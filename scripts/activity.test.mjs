import { strict as assert } from "node:assert";
import { test } from "node:test";
import { activityOf } from "../client/activity.ts";

const agent = { status: "running", background: false, parentAgentId: null, requiresAttention: false, attentionReason: null };
for (const [name, changes, expected] of [
  ["running", {}, "running"],
  ["background shell", {status:"idle", backgroundWork:{count:1}}, "waiting"],
  ["no live work", {status:"idle", backgroundWork:{count:0}}, null],
  ["active turn takes precedence", {backgroundWork:{count:2}}, "running"],
  ["hidden helper with shell", {background:true,status:"idle",backgroundWork:{count:1}}, null],
  ["starting", {status: "initializing"}, "running"],
  ["permission overrides running", {requiresAttention:true, attentionReason:"permission"}, "permission"],
  ["error", {status:"error"}, "error"],
  ["error notice", {status:"idle", requiresAttention:true, attentionReason:"error"}, "error"],
  ["completion notice", {status:"idle", requiresAttention:true, attentionReason:"finished"}, "finished"],
  ["cleared notice", {status:"idle", attentionReason:"finished"}, null],
  ["helper", {background:true}, null],
  ["subagent", {parentAgentId:"abc"}, null],
  ["closed", {status:"closed", requiresAttention:true, attentionReason:"error"}, null],
]) test(name, () => assert.equal(activityOf({...agent, ...changes}), expected));
import { stableRows } from "../client/activity.ts";
import { questionTracker } from "../server/questions.ts";

test("activity rows stay in place across timestamp changes and new arrivals", () => {
  const old = [{key:"a"}, {key:"b"}, {key:"c"}];
  const next = [{key:"d"}, {key:"c"}, {key:"a", updated:true}];
  assert.deepEqual(stableRows(old, next), [next[2], next[1], next[0]]);
});

test("questions take priority over approval and running but never expose closed sessions", () => {
  assert.equal(activityOf(agent, "question"), "question");
  assert.equal(activityOf({...agent, requiresAttention:true, attentionReason:"permission"}, "question"), "question");
  assert.equal(activityOf({...agent, status:"closed"}, "question"), null);
});

test("pending tool requests override running even with no attention flag", () => {
  assert.equal(activityOf(agent, "permission"), "permission");
  const tracker = questionTracker();
  assert.equal(tracker.update("a", [{kind:"tool"}]), true);
  assert.deepEqual(tracker.snapshot(), [{id:"a",kind:"permission"}]);
  assert.equal(tracker.update("a", [{kind:"tool"}]), false);
  tracker.update("a", [{kind:"tool"}, {kind:"question"}]);
  assert.deepEqual(tracker.snapshot(), [{id:"a",kind:"question"}]);
  tracker.update("a", [{kind:"tool"}]);
  assert.deepEqual(tracker.snapshot(), [{id:"a",kind:"permission"}]);
  tracker.update("a", []);
  assert.deepEqual(tracker.snapshot(), []);
});
