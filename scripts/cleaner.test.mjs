import { test } from "node:test";
import assert from "node:assert/strict";
import { safeSpace, safeMember, spaceStamp } from "../shared/cleanerRules.ts";

const space = { id:"w", name:"Shop", workspaceKind:"directory", status:"done", workspaceDirectory:"/demo" };
test("bulk cleanup skips managed worktrees, busy workspaces and the side chat workspace", () => {
  assert.ok(safeSpace(space));
  for(const patch of [{workspaceKind:"worktree"},{workspaceKind:"checkout"},{status:"running"},{status:"attention"},
    {waitingOn:1},{archivingAt:"now"},{background:true},{metadata:{mira:"btw"}}]) assert.equal(safeSpace({...space,...patch}),false);
});
test("a new message or a pin change invalidates the selection", () => {
  for(const patch of [{lastUserMessageAt:"today"},{updatedAt:"now"},{pinnedAt:"t"},{activityAt:"next"},{title:"new"}])
    assert.notEqual(spaceStamp(space),spaceStamp({...space,...patch}));
});
test("a busy or unanswered member protects the whole workspace", () => {
  const tab = {status:"idle",pendingPermissions:[]};
  assert.ok(safeMember(tab));
  for(const patch of [{status:"running"},{activeTurn:{}},{waitingOn:1},{nextTurnPending:true},{backgroundWork:{count:1}},
    {pendingPermissions:[{}]},{requiresAttention:true},{metadata:{miraFollowUp:{}}}]) assert.equal(safeMember({...tab,...patch}),false);
});

import {choiceKey, isKept, externalChild} from "../shared/cleanerRules.ts";
import {canArchiveTab} from "../shared/delegated.ts";

test("remember exclusions by kind, including indirect workspace archives", () => {
  const w={id:"w",workspaceId:"w",child:false,members:["a","b"]};
  const child={id:"a",workspaceId:"w",child:true,members:["a"]};
  assert.equal(choiceKey(w),"w:w");
  for(const key of ["a:a","w:w"]) {
    assert.ok(isKept(child,new Set([key])));
    assert.ok(isKept(w,new Set([key])));
  }
  assert.equal(isKept(child,new Set(["a:b"])),false);
  assert.equal(isKept(w,new Set(["w:a"])),false);
});
test("cross-workspace descendants prevent cascading archive", () => {
  const child = {id:"a",labels:{"paseo.parent-agent-id":"p"}};
  assert.ok(externalChild(new Set(["p"]),[child]));
  assert.equal(externalChild(new Set(["a","p"]),[child]),false);
  assert.equal(externalChild(new Set(["p"]),[{...child,archivedAt:"y"}]),false);
});
test("unresolved follow-ups and unknown attention block cleanup, completed subagents are eligible", () => {
  const a = {id:"a",workspaceId:"w",labels:{"paseo.parent-agent-id":"parent"},status:"idle",
    lastUserMessageAt:null,requiresAttention:true,attentionReason:"finished",pendingPermissions:[]};
  assert.ok(canArchiveTab(a,"w"));
  for (const patch of [{metadata:{miraFollowUp:{}}},{attentionReason:null},{attentionReason:"permission"},{waitingOn:1},{lastUserMessageAt:"now"}]) {
    assert.equal(canArchiveTab({...a,...patch},"w"),false);
  }
});

import {archiveBatches} from "../shared/cleanerRules.ts";
const batch = Array.from({length:10},(_,n)=>({id:String(n),child:true,stamp:"a"}));
test("stop while refreshing starts no archive", async () => {
  let active=true, calls=0;
  const n=await archiveBatches(batch,async()=>{active=false;return batch},async()=>{calls++;return true},()=>active,()=>{});
  assert.equal(n,0);
  assert.equal(calls,0);
});
test("cancel drains only in-flight archives and prevents another refresh", async () => {
  let active=true, reads=0, calls=0;
  const n=await archiveBatches(batch,async()=>{reads++;return batch},async()=>{
    calls++; await Promise.resolve(); active=false; return true;
  },()=>active,()=>{});
  assert.equal(n,4);
  assert.equal(calls,4);
  assert.equal(reads,1);
});
test("each wave rechecks stamps, skips missing or changed rows and tolerates failures", async () => {
  let reads=0, calls=[], progress=[];
  const n=await archiveBatches(batch,async()=>++reads===1?batch:batch.filter(r=>r.id!=="4").map(r=>r.id==="5"?{...r,stamp:"b"}:r),
    async r=>{calls.push(r.id);if(r.id==="6")throw Error("failed");return true},()=>true,i=>progress.push(i));
  assert.equal(n,7);
  assert.equal(reads,3);
  assert.deepEqual(calls,["0","1","2","3","6","7","8","9"]);
  assert.deepEqual(progress,batch.map((_,i)=>i+1));
});

import {archiveChildrenInWaves, archiveStepMs} from "../shared/cleanerRules.ts";

test("3, 5 and 7 dispatch together; replies advance only by actual successes in arrival order",async()=>{
  const pending=[], shown=[];
  const run=archiveChildrenInWaves(Array.from({length:17},(_,i)=>i),slice=>{
    const reply=Promise.withResolvers();
    pending.push({slice,reply});
    return reply.promise;
  },()=>true,n=>shown.push(n));
  assert.deepEqual(pending.map(p=>p.slice.length),[3,5,7]);
  assert.deepEqual(shown,[]);
  pending[1].reply.resolve(4);
  await Promise.resolve();
  assert.deepEqual(shown,[4]);
  pending[0].reply.resolve(3);
  pending[2].reply.resolve(7);
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.deepEqual(shown,[4,7,14]);
  assert.deepEqual(pending[3].slice,[15,16]);
  pending[3].reply.resolve(2);
  assert.equal(await run,16);
  assert.deepEqual(shown,[4,7,14,16]);
});

test("cancelling waits for the dispatched slices without starting a second wave",async()=>{
  let current=true;
  const calls=[];
  const n=await archiveChildrenInWaves(Array(50).fill(0),async rows=>{
    calls.push(rows.length);
    await Promise.resolve();
    current=false;
    return rows.length;
  },()=>current,()=>assert.fail("no updates after cancel"));
  assert.equal(n,15);
  assert.deepEqual(calls,[3,5,7]);
});

test("a transport error does not replay successful siblings or send another wave",async()=>{
  const calls=[];
  await assert.rejects(archiveChildrenInWaves(Array(20).fill(0),async rows=>{
    calls.push(rows.length);
    if(rows.length===5) throw Error("network");
    return rows.length;
  },()=>true,()=>{}),/network/);
  assert.deepEqual(calls,[3,5,7]);
});

test("display steps accelerate continuously across replies and stay bounded",()=>{
  for(let i=1;i<=200;i++){
    assert.ok(archiveStepMs(i)<=archiveStepMs(i-1));
    assert.ok(archiveStepMs(i)>=16);
  }
  assert.ok(archiveStepMs(3)<archiveStepMs(2));
  assert.ok(archiveStepMs(8)<archiveStepMs(7));
});

import {initialUnchecked, bulkSelection} from "../shared/cleanerRules.ts";
import {cleanerMode} from "../shared/delegated.ts";
test("direct chats and their containing spaces always start unchecked, even on select all",()=>{
  const rows=[{child:true,id:"auto"},{child:true,id:"mine",manual:true},{child:false,id:"space",manual:true}];
  const initial=initialUnchecked(rows);
  assert.deepEqual([...initial],["a:mine","w:space"]);
  const cleared=bulkSelection(rows,initial,true);
  assert.deepEqual(bulkSelection(rows,cleared,false),initial);
  initial.delete("a:mine");
  assert.ok(!bulkSelection(rows,initial,false).has("a:mine"));
  assert.ok(initialUnchecked(rows).has("a:mine"));
});
test("a confirmed sender can recover a detached closed task but never auto-select a user turn",()=>{
  const tab={id:"a",workspaceId:"w",status:"closed",lastUserMessageAt:null,pendingPermissions:[]};
  assert.equal(cleanerMode(tab,"w"),null);
  assert.equal(cleanerMode(tab,"w","source"),"auto");
  assert.equal(cleanerMode({...tab,background:true},"w","source"),"auto");
  const mine={...tab,status:"idle",lastUserMessageAt:"time"};
  assert.equal(cleanerMode(mine,"w","source"),"manual");
  assert.equal(cleanerMode({...mine,labels:{"paseo.parent-agent-id":"p"}},"w"),"manual");
  for(const patch of [{background:true},{waitingOn:1},{activeTurn:{}},{status:"running"},{pendingPermissions:[{}]},
    {labels:{mira:"btw"}},{backgroundWork:{count:1}},{metadata:{miraWork:true}},{lastUserMessageAt:undefined}])
    assert.equal(cleanerMode({...mine,...patch},"w","source"),null);
});
