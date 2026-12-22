import { strict as assert } from "node:assert";
import { test } from "node:test";
import { activityOf, recentChats, byUserMessage, recentByMessage, singleOpenChats, keepViewed } from "../client/activity.ts";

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

test("the only open chat stays primary alongside closed history", () => {
  const [a, b, c, d] = ["a","b","c","d"].map(key => ({key}));
  const groups = [{key:"docs", items:[b,a]}, {key:"tools", items:[c,d]}];
  const rows = singleOpenChats(groups, [a,c,d]);
  assert.deepEqual([...rows], [["docs",a]]);
  assert.equal(singleOpenChats(groups, [b]).get("docs"), b);
  assert.equal(singleOpenChats(groups, []).size, 0);
  assert.equal(singleOpenChats(groups, [a,b]).size, 0);
});

test("Recent keeps five chats across closure and backfills after archive", () => {
  const chats = Array.from("abcdefg", (id,i) => ({id,key:id,status:i<2?"running":"closed"}));
  const times = new Map(chats.map(({id},i) => [id,new Date(10000-i*1000).toISOString()]));
  const groups = [{key:"a",items:chats.filter((_,i)=>i%2===0)}, {key:"b",items:chats.filter((_,i)=>i%2===1)}];
  const ids = () => recentByMessage(groups,times).folders.flatMap(group=>group.items.map(item=>item.id)).join("");
  assert.equal(ids(),"abcde");
  chats[0].status = chats[1].status = "closed";
  assert.equal(ids(),"abcde");
  times.delete("c");
  assert.equal(ids(),"abdef");
  times.set("g",new Date(12000).toISOString());
  assert.equal(ids(),"gabde");
});

test("Recent expands five at a time and collapses without changing send order", () => {
  const chats = Array.from({length:12}, (_,i)=>({id:String(i),key:String(i)}));
  const sent = new Map(chats.map(({id},i)=>[id,new Date(30000+i*1000).toISOString()]));
  const groups = [{key:"work",items:chats}];
  for (const [limit,count,more] of [[5,5,true],[10,10,true],[15,12,false],[5,5,true]]) {
    const result = recentByMessage(groups,sent,limit);
    assert.equal(result.hasMore,more);
    assert.equal(result.count,count);
    assert.deepEqual(result.folders[0].items,chats.slice().reverse().slice(0,count));
  }
  assert.equal(recentByMessage(groups,new Map([...sent].slice(0,5))).hasMore,false);
});

test("keepViewed holds the opened completed chat in place until the user leaves it", () => {
	const a = { key: "a" }, b = { key: "b" }, c = { key: "c" };
	const previous = [{ key: "w1", items: [a, b, c] }];
	const cleared = [{ key: "w1", items: [a, c] }];
	assert.deepEqual(keepViewed(previous, cleared, "b"), [{ key: "w1", items: [a, b, c] }]);
	assert.equal(keepViewed(previous, cleared, null), cleared);
	assert.equal(keepViewed(previous, cleared, "x"), cleared);
	// The last completed chat in a workspace keeps its folder while open.
	assert.deepEqual(keepViewed([{ key: "w2", items: [b] }], [], "b"), [{ key: "w2", items: [b] }]);
	// A chat that was never completed is not added.
	assert.deepEqual(keepViewed([], cleared, "b"), cleared);
});
