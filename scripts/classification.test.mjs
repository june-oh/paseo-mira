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
  const f = { auto, wait, started, calls:0, writes:0, metadata:{}, handlers };
  const handle = {
    current: () => ({metadata:f.metadata}),
    refresh: async () => ({metadata:f.metadata}),
    setMetadata: async patch => { f.writes++; Object.assign(f.metadata,patch); }
  };
  const context = {paseo:{workspaces:{ref:()=>handle,list:async()=>({entries:[{id:"sample"}]})}}};
  const api = {
    questionTracker, helperTracker, questions:"questions",
    classifyOne:"one", classifyMissing:"batch", listModels:"models",
    resolveModel:async()=>({model:"mock",label:"mock"}),
    classify:async()=>{f.calls++; started.resolve(); await wait.promise; return {category:["auto"],brand:[]}},
    mergeBrands:x=>x, isTagged:()=>true
  };
  new Function("exports","require",js)(mod,()=>api);
  mod.default({
    registerSettings:()=>({read:async()=>({status:"ready",values:{auto:f.auto,provider:"",model:""}})}),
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
