import { helperTracker } from "../server/helpers.ts";
import { questionTracker } from "../server/questions.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Run the actual event and RPC handlers against an in-memory host. No model or CLI calls.
function fixture(auto = true) {
  const source = readFileSync(new URL("../index.server.ts", import.meta.url), "utf8");
  const js = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod = {}, handlers = {}, wait = Promise.withResolvers(), started = Promise.withResolvers();
  const f = { auto, wait, started, calls:0, writes:0, metadata:{}, handlers, chat:null, others:[], icons:0 };
  const handle = {
    current: () => ({metadata:f.metadata}),
    refresh: async () => ({metadata:f.metadata}),
    setMetadata: async patch => { f.writes++; Object.assign(f.metadata,patch); }
  };
  const context = {paseo:{workspaces:{ref:()=>handle,list:async()=>({entries:[{id:"sample"}]})},
    agents:{list:async()=>({entries:f.chat?[{agent:f.chat},...f.others.map(agent=>({agent}))]:[]}),ref:()=>({
      refresh:async()=>({agent:f.chat}), setMetadata:async patch=>{Object.assign(f.chat.metadata,patch)},
      timeline:{refetch:async()=>({entries:[]})}})}}};
  const api = {
    questionTracker, helperTracker, questions:"questions", undoer: () => ({}), contextReader: () => async () => null, dictation:()=>({close(){}}),
    classifyOne:"one", classifyMissing:"batch", listModels:"models",
    resolveModel:async()=>({model:"mock",label:"mock"}),
    classify:async()=>{f.calls++; started.resolve(); await wait.promise; return {category:["auto"],brand:[]}},
    mergeBrands:x=>x, suggestIcon:async()=>{f.icons++; await f.asking?.(); return "brand:paseo"}, isTagged:()=>true
  };
  new Function("exports","require",js)(mod,()=>api);
  mod.default({
    registerSettings:()=>({subscribe(){return ()=>{}},read:async()=>({status:"ready",values:{auto:f.auto,provider:"",model:""}})}),
    handle:(key,cb)=>handlers[key]=(input={})=>cb(input,context),
    addHook:(name,cb)=>{
      if(name==="agent.turn.after") f.turn=()=>cb({agent:{workspaceId:"sample"},outcome:{kind:"completed"}},context);
      return () => {};
    }
  });
  return f;
}

test("Concurrent turns and a bulk run share the same reservation",async()=>{
  const f=fixture();
  const turns=Promise.all([f.turn(),f.turn()]);
  await f.started.promise;
  assert.equal((await f.handlers.batch()).skipped,1);
  f.wait.resolve(); await turns;
  assert.equal(f.calls,1); assert.equal(f.writes,1);
});
test("Manual save during classification wins, even without a category",async()=>{
  const f=fixture(), pending=f.turn();
  await f.started.promise; f.metadata={classifiedBy:"manual",brand:["python"]};
  f.wait.resolve(); await pending;
  assert.equal(f.writes,0); assert.equal(f.metadata.classifiedBy,"manual");
});
test("Turning auto off during a request prevents its write",async()=>{
  const f=fixture(), pending=f.turn();
  await f.started.promise; f.auto=false; f.wait.resolve(); await pending;
  assert.equal(f.writes,0);
});
test("Disabled auto makes no calls. Explicit preview never saves",async()=>{
  const f=fixture(false); f.wait.resolve(); await f.turn(); assert.equal(f.calls,0);
  await f.handlers.one({workspaceId:"sample",apply:false});
  assert.equal(f.writes,0); assert.equal(f.calls,1);
});
test("Existing tags edited during batch are preserved and the lock is released",async()=>{
  const f=fixture(), pending=f.handlers.batch();
  await f.started.promise; f.metadata.brand=["github"]; f.wait.resolve();
  assert.equal((await pending).skipped,1);
  assert.equal(f.writes,0); assert.equal((await f.handlers.batch()).done,1);
});

test("A chat gets one icon and keeps the one the user picked",async()=>{
  const f=fixture(); f.wait.resolve();
  f.chat={id:"a",title:"Mira",workspaceId:"sample",updatedAt:new Date().toISOString(),metadata:{}};
  await f.handlers.batch(); await new Promise(r=>setTimeout(r,20));
  assert.equal(f.icons,0,"a lone chat shows the workspace icon");
  f.others=[{id:"b",workspaceId:"sample",updatedAt:"2020-01-01T00:00:00Z",metadata:{}}];
  await f.handlers.batch(); await new Promise(r=>setTimeout(r,20));
  assert.equal(f.chat.metadata.miraIcon,"brand:paseo");
  await f.handlers.batch(); await new Promise(r=>setTimeout(r,20));
  assert.equal(f.icons,1);
  f.chat.metadata={}; f.asking=async()=>{f.chat.metadata.miraIcon="cat:문서"};
  await f.handlers.batch(); await new Promise(r=>setTimeout(r,20));
  assert.equal(f.chat.metadata.miraIcon,"cat:문서");
});
