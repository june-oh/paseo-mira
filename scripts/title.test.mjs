import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {categoryTitle,canName, initialTitle, hasTitleOwner} from "../server/title.ts";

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
    const api={categoryTitle,canName,initialTitle,contextTitlesEnabled:async()=>mode==="external",
      renameNewAgent:async(_,name)=>writes.push(name),questionTracker:()=>({})};
    new Function("exports","require",js)(mod,()=>api);
    const dispose=mod.default({registerSettings:()=>({read:async()=>({status:"ready",values:{autoTitle:mode!=="disabled",auto:false}})}),
      handle(){},addHook(name,cb){hooks[name]=cb;return ()=>{}}});
    const agent={id:"a",workspaceId:"w",title};
    const context={paseo:{agents:{ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>({
      entries:[{turnId:"t",item:{type:"user_message",text:prompt}}]})}})},
      workspaces:{ref:()=>({refresh:async()=>({title,metadata:{category:["개발","연구"]}}),setTitle:async name=>writes.push(name)})}}};
    if(mode!=="existing"){
      await hooks["workspace.create.after"]({workspace:{id:"w"}});
      await hooks["agent.create.after"]({agent});
    }
    for(let i=0;i<2;i++) await hooks["agent.turn.after"]({agent,turnId:"t",outcome:{kind:"completed"}},context);
    assert.deepEqual(writes,mode.startsWith("new")?["[개발] Mira 자동 제목 추가","[개발] Mira 자동 제목 추가"]:[]);
    dispose();
  });
}

test("automatic titles use a specific task once, even on a second pass", () => {
  const title = categoryTitle("GPU 논문 검토", ["연구","개발"]);
  assert.equal(title, "[논문] GPU 논문 검토");
  assert.equal(categoryTitle(title, ["개발"]), title);
  assert.equal(canName(title, title), false);
  assert.equal(categoryTitle("로고 시안", undefined), "[로고] 로고 시안");
  assert.equal(categoryTitle("여름 계획", []), "[일반] 여름 계획");
  assert.equal(categoryTitle("Build a tool", ["개발"]), "[Dev] Build a tool");
});

test("specific tasks beat a generic workspace category", () => {
  for (const [title,tag] of [["도트 그림 제작","픽셀아트"],["MCP 연결","MCP 연동"],["VoiceInput 배포","배포"],["모니터 대시보드","모니터링"],["메일 첨부 받기 확장 프로그램","브라우저 확장"],["Dify 문서 번역","번역"],["음성 받아쓰기 앱","ASR 개발"],["웨딩홀 비교 사이트","비교 사이트"],["앱 만들기","앱"],["주간보고 작성","보고서"],["UI 사용성 점검","UI/UX"],["버그 수정","디버깅"],["아침 브리핑","브리핑"]]) {
    assert.equal(categoryTitle(title, ["개발"]), "["+tag+"] "+title);
  }
  assert.equal(categoryTitle("[업무] MCP 연결",["개발"]), "[업무] MCP 연결");
  assert.equal(categoryTitle("Publish desktop app release",["개발"]), "[Release] Publish desktop app release");
});

import { tasks, taskLabel, displayTitle, matchesTask } from "../shared/tasks.ts";
test("All task labels translate across clients and stay searchable", () => {
  assert.equal(new Set(tasks.map(row=>row[0])).size,tasks.length);
  for (const row of tasks) for (const [i,locale] of ["ko-KR","en-US","ja-JP","zh-CN"].entries()) {
    assert.ok(row[i].trim());
    const expected = ["음성인식","음성합성","UI·UX"].includes(row[0]) ? row[1] : row[i];
    assert.equal(taskLabel(row[0],locale),expected);
    assert.ok(matchesTask(row[0],row[i]));
    for(const prefix of row.slice(0,4)) assert.equal(displayTitle("["+prefix+"] Demo", locale),"["+expected+"] Demo");
  }
  assert.equal(displayTitle("[Team] Demo","ja"),"[Team] Demo");
  assert.equal(categoryTitle("Fix browser extension",[]),"[Browser extension] Fix browser extension");
  assert.equal(categoryTitle("音声認識を改善",[]),"[ASR] 音声認識を改善");
  assert.equal(categoryTitle("优化数据库",[]),"[数据库] 优化数据库");
});

test("technical subjects and activities are independent", () => {
  for(const [title,tag] of [["ASR연구","ASR 연구"],["ASR개발","ASR 개발"],["ASR 배포","ASR 배포"],["TTS 모델 학습","TTS 학습"],["API テスト","API テスト"],["ASR研究","ASR 研究"],["TTS开发","TTS 开发"],["ASR research","ASR Research"]]){
    assert.equal(categoryTitle(title,[]),"["+tag+"] "+title);
  }
  assert.equal(displayTitle("[ASR 개발] VoiceInput","en"),"[ASR Dev] VoiceInput");
  assert.equal(displayTitle("[ASR 연구] VoiceInput","ja"),"[ASR 研究] VoiceInput");
  assert.equal(displayTitle("[TTS 연구] Demo","zh-CN"),"[TTS 研究] Demo");
  assert.equal(categoryTitle("VoiceInput 배포",["음성인식","연구"]),"[ASR 배포] VoiceInput 배포");
  assert.equal(categoryTitle("SNS 게시",["음성인식","개발"]),"[SNS] SNS 게시");
});

import { sidebarTitle } from "../shared/tasks.ts";
test("sidebar aliases are isolated by row and expire on rename", () => {
  const names = { workspace: ["[웹] Demo 개발", "[Web] Demo"], a: ["[Plugin 개발] Sample for Host","[Plugin] Sample"] };
  assert.equal(sidebarTitle("[웹] Demo 개발","ko",names),"[Web] Demo");
  assert.equal(sidebarTitle("[Plugin 개발] Sample for Host","ko",names,"a"),"[Plugin] Sample");
  assert.equal(sidebarTitle("Renamed","ko",names,"a"),"Renamed");
  assert.equal(sidebarTitle("Custom","ja",names,"b"),"Custom");
  assert.equal(sidebarTitle("[TTS] TTS 비교","ko"),"[TTS] 비교");
  assert.equal(sidebarTitle("[배포] Tool v1.2 배포","en"),"[Release] Tool v1.2");
  assert.equal(sidebarTitle("[문서] 문서","ko"),"문서");
  assert.equal(sidebarTitle("[ASR 연구] Demo","ja"),"[ASR 研究] Demo");
});
