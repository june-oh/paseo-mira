import { strict as assert } from "node:assert";
import { test } from "node:test";
import { activityOf, recentChats, byUserMessage } from "../client/activity.ts";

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
import { messageTimes, questionTracker } from "../server/questions.ts";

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

test("recent chats keep global order, combine adjacent rows only and stop at five", () => {
  const refs = "abcdef".split("").map(key => ({key}));
  const groups = [
    {key:"A", items:[refs[0],refs[2],refs[3],refs[5]]},
    {key:"B", items:[refs[1],refs[4]]},
  ];
  const result = recentChats(refs,groups);
  assert.equal(result.count,5);
  assert.deepEqual(result.folders.map(f => f.key),["A","B","A","B"]);
  assert.deepEqual(result.folders.flatMap(f => f.items),refs.slice(0,5));
  assert.equal(recentChats(refs.slice().reverse(),groups).folders[0].items[0].key,"f");
  assert.deepEqual(recentChats([],groups),{count:0,folders:[]});
});

test("recent order follows sends, ignores completions and skips chats without user input", () => {
  const times = messageTimes();
  const refs = ["a","b","c","d"].map(id => ({id,key:id}));
  const first = "2026-12-20T10:00:00Z";
  const second = "2026-12-20T10:03:00Z";
  const third = "2026-12-20T10:09:00Z";
  const order = items => byUserMessage(items,new Map(times.snapshot().map(x=>[x.id,x.at]))).map(x=>x.id);
  times.update("a",first);
  times.update("b",second);
  times.update("c",second);
  times.update("d",null);
  assert.deepEqual(order(refs),["b","c","a"]);
  assert.equal(times.update("a",first),false);
  assert.deepEqual(order(refs.slice().reverse().map(ref=>({...ref,lastActivityAt:third}))),["b","c","a"]);
  assert.equal(times.update("a",third),true);
  assert.deepEqual(order(refs),["a","b","c"]);
  times.update("b",null);
  assert.deepEqual(order(refs),["a","c"]);
});
