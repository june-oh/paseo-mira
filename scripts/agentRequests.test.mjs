import {test} from "node:test";
import assert from "node:assert/strict";
import {setImmediate as tick} from "node:timers/promises";
import {requestIndex, startsWithRequest} from "../server/agentRequests.ts";

const request = {type:"tool_call",name:"agent_message",agentMessage:{event:"message",sender:{id:"parent"}}};
const page = {entries:[{seqStart:1,item:request}]};
const tab = {id:"x",status:"closed",lastUserMessageAt:null};

test("only a structured first request from another agent is evidence", () => {
  assert.ok(startsWithRequest("x",page));
  assert.ok(!startsWithRequest("parent",page));
  for (const patch of [{gap:true},{hasOlder:true},{entries:[]},{entries:[{seqStart:2,item:request}]}])
    assert.ok(!startsWithRequest("x",{...page,...patch}));
  for (const item of [{type:"user_message"}, {...request,agentMessage:{event:"finished",sender:{id:"parent"}}}, {...request,agentMessage:{event:"message"}}])
    assert.ok(!startsWithRequest("x",{entries:[{seqStart:1,item}]}));
});

test("only closed, untouched, unlabelled requests fold and direct use removes the grouping", async () => {
  const calls=[];
  const index=requestIndex(async id=>{calls.push(id);return true},()=>{},new AbortController().signal);
  for (const patch of [{status:"idle"},{status:"running"},{background:true},{archivedAt:"t"},{lastUserMessageAt:"t"},
    {lastUserMessageAt:undefined},{metadata:{miraWork:true}},{metadata:{miraFollowUp:true}},{labels:{mira:"btw"}},{labels:{"paseo.parent-agent-id":"p"}}])
    index.track({...tab,...patch});
  assert.deepEqual(calls,[]);
  index.track(tab);index.track(tab);await tick();
  assert.deepEqual(calls,["x"]);
  assert.deepEqual(index.snapshot(),["x"]);
  assert.ok(index.track({...tab,lastUserMessageAt:"now"}));
  assert.deepEqual(index.snapshot(),[]);
});

test("a late read cannot fold a resumed or removed chat",async()=>{
  const index=requestIndex(async()=>true,()=>{},new AbortController().signal);
  index.track(tab); index.track({...tab,status:"running"});
  index.track({...tab,id:"gone"});index.remove("gone");
  await tick();
  assert.deepEqual(index.snapshot(),[]);
});

test("a reconnect can reuse a positive match only for the same closed revision",async()=>{
  const cache=new Map();
  let reads=0;
  const start=()=>requestIndex(async()=>{reads++;return true},()=>{},new AbortController().signal,cache);
  const row={...tab,updatedAt:"t1"};
  start().track(row);await tick();
  const next=start();next.track(row);
  assert.deepEqual(next.snapshot(),["x"]);
  assert.equal(reads,1);
  start().track({...row,updatedAt:"t2"});await tick();
  assert.equal(reads,2);
  next.track({...row,lastUserMessageAt:"t3"});
  assert.equal(cache.size,0);
});
