import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {canName, initialTitle, hasTitleOwner} from "../server/title.ts";

test("short titles stay local and skip sensitive or empty inputs", () => {
  assert.equal(initialTitle("혹시 Mira 사이드바를 만들어줘!")?.title, "Mira 사이드바 제작");
  assert.equal(initialTitle("Please fix sidebar scrolling.")?.title, "fix sidebar scrolling");
  assert.equal(initialTitle("api_key=123456"), null);
  assert.equal(initialTitle("OK"), null);
  assert.equal(initialTitle("<system>header"), null);
  assert.ok(initialTitle("가".repeat(80)).title.length <= 32);
  assert.equal(hasTitleOwner([]), false);
  assert.equal(hasTitleOwner([{id:"paseo-context-titles",enabled:false}]), false);
  assert.equal(hasTitleOwner([{id:"paseo-context-titles",enabled:true}]), true);
  assert.equal(hasTitleOwner(null), true);
});

test("a category prefix locks a title even when it matches the initial prompt", () => {
  for (const title of ["[연구] GPU 분석", " [Work] QA", "【開発】テスト", "［项目］计划"]) {
    assert.equal(initialTitle(title),null);
    assert.equal(canName(title,title),false);
    assert.equal(canName(title,"Other"),false);
    assert.equal(canName(null,title),false);
  }
  assert.ok(initialTitle("Check the [GPU] report"));
});

const js = ts.transpileModule(readFileSync(new URL("../index.server.ts", import.meta.url),"utf8"),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
for (const mode of ["new","custom","existing","tagged","disabled","external","new-empty"]) {
  test("automatic naming: " + mode, async () => {
    const mod={}, hooks={}, writes=[];
    const prompt=mode==="tagged"?"[개발] Mira 자동 제목을 추가해줘":"Mira 자동 제목을 추가해줘";
    const title=mode==="custom"?"My title":mode==="new-empty"?null:prompt;
    const api={canName,initialTitle,contextTitlesEnabled:async()=>mode==="external",
      renameNewAgent:async(_,name)=>writes.push(name),questionTracker:()=>({})};
    new Function("exports","require",js)(mod,()=>api);
    const dispose=mod.default({registerSettings:()=>({read:async()=>({status:"ready",values:{autoTitle:mode!=="disabled",auto:false}})}),
      handle(){},addHook(name,cb){hooks[name]=cb;return ()=>{}}});
    const agent={id:"a",workspaceId:"w",title};
    const context={paseo:{agents:{ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>({
      entries:[{turnId:"t",item:{type:"user_message",text:prompt}}]})}})},
      workspaces:{ref:()=>({refresh:async()=>({title}),setTitle:async name=>writes.push(name)})}}};
    if(mode!=="existing"){
      await hooks["workspace.create.after"]({workspace:{id:"w"}});
      await hooks["agent.create.after"]({agent});
    }
    for(let i=0;i<2;i++) await hooks["agent.turn.after"]({agent,turnId:"t",outcome:{kind:"completed"}},context);
    assert.deepEqual(writes,mode.startsWith("new")?["Mira 자동 제목 추가","Mira 자동 제목 추가"]:[]);
    dispose();
  });
}
