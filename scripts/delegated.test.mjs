import { test } from "node:test";
import assert from "node:assert/strict";
import { delegated, canArchiveTab, archiveTabs } from "../client/delegated.ts";

const tab = { id:"a", workspaceId:"w", labels:{"paseo.parent-agent-id":"parent"}, status:"closed", title:"Review", updatedAt:"t1", lastUserMessageAt:null, pendingPermissions:[] };

test("only tabs with a parent label belong in the delegated group", () => {
  assert.ok(delegated(tab));
  for (const labels of [{}, {"paseo.parent-agent-id":" "}, {...tab.labels,mira:"btw"}]) assert.equal(delegated({labels}), false);
  assert.equal(delegated({...tab,background:true}), false);
});

test("archive only inactive tabs without a user message in this workspace", () => {
  assert.ok(canArchiveTab(tab,"w"));
  assert.ok(canArchiveTab({...tab,status:"idle",attentionReason:"finished"},"w"));
  for (const patch of [{workspaceId:"other"}, {archivedAt:"t1"}, {labels:{}}, {lastUserMessageAt:"t1"}, {lastUserMessageAt:undefined},
    {status:"running"}, {status:"error"}, {status:"initializing"}, {attentionReason:"permission"}, {activeTurn:{}},
    {nextTurnPending:true}, {pendingPermissions:[{}]}, {waitingOn:1}, {backgroundWork:{count:1}}, {metadata:{miraWork:true}}])
    assert.equal(canArchiveTab({...tab,...patch},"w"), false, JSON.stringify(patch));
});

test("recheck after confirmation, skip changed and selected tabs, continue past failures", async () => {
  const ids = ["changed","mine","active","blocked","gone","failed","safe"];
  const changes = {changed:{updatedAt:"t2"},mine:{lastUserMessageAt:"t1"},blocked:{waitingOn:2}};
  const saved = [], progress = [];
  const result = await archiveTabs("w", ids.map(id=>({...tab,id})), id=>id==="active", id=>({
    refresh:async()=>id==="gone"?null:{agent:{...tab,id,...changes[id]}},
    archive:async()=>{ if(id==="failed") throw Error("offline"); saved.push(id); return {archivedAt:"t2"}; }
  }), done => progress.push(done));
  assert.deepEqual(progress,[1,2,3,4,5,6,7]);
  assert.equal(result,1);
  assert.deepEqual(saved,["safe"]);
});
