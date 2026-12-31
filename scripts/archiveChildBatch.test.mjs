import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { childStamp } from "../shared/cleanerRules.ts";

registerHooks({resolve(name,context,next) {
  if(name==="./host") return {url:"data:text/javascript,export const connectHost=()=>globalThis.archiveTestHost",shortCircuit:true};
  return next(name.startsWith("../shared/") && !name.endsWith(".ts") ? name+".ts" : name,context);
}});
const { archiveChildBatch,archiveConnection } = await import("../server/archiveChildBatch.ts");

test("bulk transport only gets unchanged delegated leaves, no terminals",async()=>{
  const child = id=>({id,workspaceId:"w",title:id,updatedAt:"then",status:"idle",lastUserMessageAt:null,
    labels:{"paseo.parent-agent-id":"root"},pendingPermissions:[]});
  const rows=["a","b","c","d"].map(child).map(a=>({id:a.id,workspaceId:a.workspaceId,stamp:childStamp(a)}));
  const agents=[child("a"),{...child("b"),updatedAt:"now"},child("c"),{...child("d"),lastUserMessageAt:"now"},
    {...child("e"),labels:{"paseo.parent-agent-id":"c"}}];
  let closed=false;
  globalThis.archiveTestHost={connect:async()=>{},close:()=>{closed=true},closeItems:async input=>{
    assert.deepEqual(input,{agentIds:["a"],terminalIds:[]});
    return {agents:[{agentId:"a",archivedAt:"now"}]};
  }};
  const paseo={agents:{list:async()=>({entries:agents.map(agent=>({agent}))})}};
  const pool=archiveConnection();
  assert.deepEqual(await archiveChildBatch(pool,paseo,rows),{done:1});
  pool.close();
  assert.ok(closed);
  delete globalThis.archiveTestHost;
});

test("batches share one connection but never retry a failed write",async()=>{
  let connections=0, closed=0, calls=0;
  const pool=archiveConnection(()=>({connect:async()=>{connections++},close:()=>{closed++}}));
  await pool.run(async()=>calls++);
  await pool.run(async()=>calls++);
  assert.equal(connections,1);
  await assert.rejects(pool.run(async()=>{calls++;throw Error("lost")}));
  assert.equal(calls,3);
  assert.equal(closed,1);
  await pool.run(async()=>calls++);
  assert.equal(connections,2);
  pool.close();
  assert.equal(closed,2);
});

test("fresh user turns and inferred managers are protected, manual inclusion needs an exact match",async()=>{
  const task=id=>({id,workspaceId:"w",title:id,updatedAt:"v1",status:"closed",lastUserMessageAt:null,labels:{},pendingPermissions:[]});
  const agents=["auto","mine","changed","manager","protected"].map(task);
  agents[1].lastUserMessageAt="time";
  agents[4].lastUserMessageAt="time";
  const rows=agents.map(a=>({id:a.id,workspaceId:"w",stamp:childStamp(a),manual:a.id==="mine"}));
  agents[2].lastUserMessageAt="just now";
  const paseo={agents:{list:async()=>({entries:agents.map(agent=>({agent}))}),
    ref:id=>({timeline:{refetch:async()=>({entries:[{seqStart:1,item:{type:"tool_call",name:"agent_message",agentMessage:{event:"message",sender:{id:id==="auto"?"manager":"root"}}}}]})}})}};
  const pool={run:work=>work({closeItems:async({agentIds})=>{
    assert.deepEqual(agentIds,["auto","mine"]);
    return {agents:agentIds.map(agentId=>({agentId,archivedAt:"now"}))};
  }})};
  assert.deepEqual(await archiveChildBatch(pool,paseo,rows),{done:2});
});
