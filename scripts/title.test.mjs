import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {helperTracker} from "../server/helpers.ts";
import {categoryTitle,canName, chatTopics, givenTitle, needsWiderTitle, initialTitle, hasTitleOwner, isTagged, contextTitlesRenames} from "../server/title.ts";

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
  assert.equal(contextTitlesRenames({values:{replaceExisting:false,tab:{enabled:true}}}), false);
  assert.equal(contextTitlesRenames({values:{replaceExisting:true,tab:{enabled:true}}}), true);
  assert.equal(contextTitlesRenames({values:{replaceExisting:true,tab:{enabled:false}}}), false);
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
function load(mode, extra = {}) {
  const mod={}, hooks={}, handlers={}, writes=[];
  const api={categoryTitle,canName,chatTopics,givenTitle,needsWiderTitle,retitleWorkspace:{name:"title.workspace"},initialTitle,isTagged,contextTitlesEnabled:async()=>mode==="external",
    renameNewAgent:async(_,name)=>writes.push(name),questionTracker:()=>({}),helperTracker, undoer: () => ({}), contextReader: () => async () => null, dictation:()=>({close(){}}),
    retitleChat:{name:"title.retitle"},retitleRaw:{name:"title.fill"},...extra};
  new Function("exports","require",js)(mod,()=>api);
  const dispose=mod.default({registerSettings:()=>({subscribe(){return ()=>{}},read:async()=>({status:"ready",values:{autoTitle:mode!=="disabled",aiTitle:mode==="ai",auto:false}})}),
    handle(def,fn){if(def) handlers[def.name]=fn},addHook(name,cb){hooks[name]=cb;return ()=>{}}});
  return {hooks,handlers,writes,dispose};
}
function context(agent, prompt, title) {
  const now=new Date().toISOString();
  return {paseo:{agents:{ref:()=>({refresh:async()=>({agent:{...agent}}),timeline:{refetch:async()=>({
    entries:[{turnId:"t",item:{type:"user_message",text:prompt}}]})}}),list:async()=>({entries:[{agent}]})},
    workspaces:{ref:()=>({refresh:async()=>({title,createdAt:now,metadata:{category:["개발","연구"]}}),setTitle:async name=>writes(name),setMetadata:async()=>{}})}}};
  function writes(){}
}
for (const mode of ["new","custom","old","tagged","disabled","external","new-empty","busy","link"]) {
  test("automatic naming: " + mode, async () => {
    const {hooks,writes,dispose}=load(mode);
    const prompt=mode==="tagged"?"[개발] Mira 자동 제목을 추가해줘":mode==="link"?"https://github.com/acme/tool\n\nMira 자동 제목을 추가해줘":"Mira 자동 제목을 추가해줘";
    const first=prompt.split("\n")[0];
    const title=mode==="custom"?"My title":mode==="new-empty"?null:first;
    const created=mode==="old"?new Date(Date.now()-3*864e5).toISOString():new Date().toISOString();
    const agent={id:"a",workspaceId:"w",title,createdAt:created,activeTurn:mode==="busy"};
    const ctx=context(agent,prompt,title);
    ctx.paseo.workspaces.ref=()=>({refresh:async()=>({title,createdAt:created,metadata:{category:["개발","연구"]}}),setTitle:async name=>writes.push(name),setMetadata:async()=>{}});
    await hooks["agent.turn.after"]({agent,turnId:"t",outcome:{kind:"completed"}},ctx);
    agent.activeTurn=false;
    await hooks["agent.turn.after"]({agent,turnId:"t2",outcome:{kind:"completed"}},ctx);
    const named=["[개발] Mira 자동 제목 추가","[개발] Mira 자동 제목 추가"];
    assert.deepEqual(writes,["new","new-empty","busy","link"].includes(mode)?named:[]);
    dispose();
  });
}

test("the manual action renames a chat whose title someone else kept", async () => {
  const {handlers,writes,dispose}=load("external");
  const agent={id:"a",workspaceId:"w",title:"Context title",createdAt:new Date(Date.now()-5*864e5).toISOString()};
  const ctx=context(agent,"Mira 자동 제목을 추가해줘","Other workspace");
  ctx.paseo.workspaces.ref=()=>({refresh:async()=>({title:"Other workspace",metadata:{}}),setTitle:async name=>writes.push(name),setMetadata:async()=>{}});
  assert.deepEqual(await handlers["title.retitle"]({agentId:"a"},ctx),{title:"[일반] Mira 자동 제목 추가"});
  assert.deepEqual(writes,["[일반] Mira 자동 제목 추가"]);
  dispose();
});

test("links fall through to the next line and secrets still stop", () => {
  assert.equal(initialTitle("https://github.com/acme/tool\n\n이걸로 봇들을 묶어서 쓸 수 있냐")?.title, "이걸로 봇들을 묶어서 쓸 수 있냐");
  const only = initialTitle("https://huggingface.co/acme/Model-1");
  assert.equal(only.title, null);
  assert.equal(only.provisional, "https://huggingface.co/acme/Model-1");
  assert.equal(initialTitle("https://x.dev\ntoken=abc"), null);
  assert.equal(canName("https://github.com/acme/tool", "https://github.com/acme/tool"), true);
  assert.equal(canName("Mira 사이드바 상태 점 넣고 제목 자동…", "Mira 사이드바 상태 점 넣고 제목 자동 생성 고치기"), true);
  assert.equal(canName("Mira", "Mira 사이드바 상태 점"), false);
});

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

test("workspace topics drop tags and secrets and keep a tag only when every chat has it", () => {
  assert.deepEqual(chatTopics(["[개발] Mira", "[개발] 용어집 정리", null]), {topics: ["Mira", "용어집 정리"], tag: "개발"});
  assert.deepEqual(chatTopics(["[개발] Mira", "컨플러스"]), {topics: ["Mira", "컨플러스"], tag: null});
  assert.deepEqual(chatTopics(["api_key=123456", " "]), {topics: [], tag: null});
});

function workspace(title, given, titles, model = async () => "직접 만드는 도구") {
  const sent = [], ws = {title, metadata: {miraTitle: given}};
  const server = load("new", {suggestWorkspaceTitle: async (_p, _w, _c, topics) => { sent.push(topics); return model(ws); },
    resolveModel: async () => ({}), classify: async () => { throw Error("off"); }});
  const chats = titles.map((name, i) => ({id: "c" + i, workspaceId: "w", title: name, ...(name === "숨김" && {background: true})}));
  chats.push({id: "z", workspaceId: "other", title: "다른 곳"}, {id: "y", workspaceId: "w", title: "보관됨", archivedAt: "x"});
  const paseo = {agents: {list: async () => ({entries: chats.map(agent => ({agent}))})},
    workspaces: {ref: () => ({refresh: async () => ({...ws}), setTitle: async name => { ws.title = name; }, setMetadata: async patch => { Object.assign(ws.metadata, patch); }})}};
  return {...server, ws, sent, paseo, turn: () => server.hooks["agent.turn.after"]({agent: {id: "c1", workspaceId: "w", title: "[개발] b"}, outcome: {kind: "completed"}}, {paseo})};
}

test("renaming a workspace covers its open chats and nothing else", async () => {
  const w = workspace("내가 지은 이름", undefined, ["[개발] Mira", "컨플러스", "숨김"]);
  assert.deepEqual(await w.handlers["title.workspace"]({workspaceId: "w"}, {paseo: w.paseo}), {title: "[일반] 직접 만드는 도구"});
  assert.deepEqual(w.sent, [["Mira", "컨플러스"]]);
  assert.deepEqual(w.ws.metadata.miraTitle, {title: "[일반] 직접 만드는 도구", chats: ["c0", "c1"]});
  const typed = workspace("전", undefined, ["가나다", "라마바"], async ws => { ws.title = "방금 입력"; return "새 이름"; });
  await assert.rejects(typed.handlers["title.workspace"]({workspaceId: "w"}, {paseo: typed.paseo}));
  assert.equal(typed.ws.title, "방금 입력");
});

test("a workspace title widens only when Mira gave it and a chat joined", async () => {
  const given = {title: "[개발] Mira", chats: ["c0"]};
  const joined = workspace("[개발] Mira", given, ["[개발] Mira", "[개발] b"]);
  // load() leaves aiTitle off, so nothing may reach the model.
  await joined.turn();
  assert.equal(joined.ws.title, "[개발] Mira");
  assert.equal(joined.sent.length, 0);
  assert.equal(needsWiderTitle("[개발] Mira", givenTitle(given), ["c0", "c1"]), true);
  assert.equal(needsWiderTitle("직접 지음", givenTitle(given), ["c0", "c1"]), false);
  assert.equal(needsWiderTitle("[개발] Mira", givenTitle(given), ["c0"]), false);
  assert.equal(needsWiderTitle("[개발] Mira", givenTitle(undefined), ["c0", "c1"]), false);
});

test("a joining chat widens the title once when AI titles are on", async () => {
  const w = workspace("[개발] Mira", {title: "[개발] Mira", chats: ["c0"]}, ["[개발] Mira", "[개발] b"]);
  const server = load("ai", {suggestWorkspaceTitle: async (_p, _w, _c, topics) => { w.sent.push(topics); return "도구 모음"; }, resolveModel: async () => ({}), contextTitlesEnabled: async () => false});
  const turn = () => server.hooks["agent.turn.after"]({agent: {id: "c1", workspaceId: "w", title: "[개발] b"}, outcome: {kind: "completed"}}, {paseo: w.paseo});
  await turn(); await turn();
  assert.equal(w.ws.title, "[개발] 도구 모음");
  assert.equal(w.sent.length, 1);
});

test("link-only automatic titles respect the AI toggle", async () => {
  for (const mode of ["new", "ai"]) {
    const calls = [];
    const { hooks, dispose } = load(mode, { resolveModel: async () => ({}),
      suggestTitle: async (_api, _id, _choice, text) => { calls.push(text); return "Sample"; } });
    const title = "https://example.invalid/report";
    const agent = { id: "a", workspaceId: "w", title, createdAt: new Date().toISOString() };
    await hooks["agent.turn.after"]({ agent, turnId: "t", outcome: { kind: "completed" } }, context(agent, title, title));
    assert.deepEqual(calls, mode === "ai" ? [title] : []);
    dispose();
  }
});
