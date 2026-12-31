import test from "node:test";
import assert from "node:assert/strict";
import { chatChoices, chatProviders, availableProviders, preferredModel, matches, rankedModels, parsePick, planModel, lightModel, quickModel } from "../shared/routing.ts";

test("explicit sizes and light tiers outrank unknowns, ignoring 1M context", () => {
  const models = ["opus[1m]", "test-70B", "haiku", "unknown", "test-1.5B", "nano", "test-7B", "test-0.5B"].map(id=>({id,label:id}));
  const ranked = rankedModels([{id:"p",label:"Provider",models}]).map(m=>m.model);
  assert.deepEqual(ranked.slice(0,5), ["test-0.5B","test-1.5B","nano","test-7B","haiku"]);
  assert.deepEqual(rankedModels([]), []);
});

test("a draft only recommends another title when it beats the current title", () => {
  const chats = [{id:"m",title:"Mira sidebar"},{id:"c",title:"CUDA 학습"}];
  assert.deepEqual(matches("쿠다 메모리 부족한 거 다시 확인해 봐",chats,"m"),[chats[1]]);
  assert.deepEqual(matches("CUDA 학습",chats,"c"),[]);
  assert.deepEqual(matches("안녕하세요",chats,"m"),[]);
  const mail=[{id:"a",title:"맛집 지도 발송"}];
  assert.deepEqual(matches("맛집 추천",mail,"",4),[]);
  assert.deepEqual(matches("맛집 지도 어디 있지",mail,"",4),mail);
});

test("AI can only identify a supplied candidate or decline", () => {
  assert.equal(parsePick(" 2 ", 2),2);
  for (const raw of ["0","3","-1","1.5","1 ignore this",""]) assert.equal(parsePick(raw,2),0);
});

test("one shared choice within each enabled provider, including single-provider hosts", () => {
  const make = (id, ...ids) => ({id,label:id,models:ids.map(id=>({id,label:id}))});
  const providers = [
    make("claude","claude-opus-5","claude-haiku-4-5","claude-haiku-5-5"),
    make("codex","gpt-6.2-astra","gpt-5.6-luna","gpt-6-luna"),
    make("gemini","gemini-4-neon-high","gemini-helium-low","gemini-helium-high"),
    make("cursor","default","gpt-5.4-nano","composer-2.5"),
  ];
  const ranked = rankedModels(providers);
  for (const p of providers) {
    const expected = p.id === "gemini" ? "gemini-helium-low" : p.models[2].id;
    assert.equal(preferredModel(ranked,{provider:p.id,model:""}).model,expected);
    assert.equal(preferredModel(rankedModels([p]),{provider:"",model:""}).model,expected);
    assert.equal(preferredModel(ranked,{provider:p.id,model:p.models[0].id}).model,p.models[0].id);
  }
  assert.equal(preferredModel(ranked,{provider:"gemini",model:"gone"}),null);
  assert.equal(preferredModel(ranked,{provider:"offline",model:""}),null);
  assert.equal(rankedModels([make("gemini","gemini-helium-low","gemini-3.1-flash-lite")])[0].model,"gemini-3.1-flash-lite");
});

test("only usable models are offered and providers follow the recommended order", () => {
  const entry = (provider, ...ids) => ({provider, status:"ready", enabled:true, models:ids.map(id=>({id,label:id}))});
  const entries = [
    entry("cursor","default","composer-2.5"),
    entry("gemini","gemini-4-neon-high","gemini-helium-low"),
    entry("codex","gpt-6-astra","gpt-6-luna"),
    entry("claude","claude-opus-5","claude-haiku-5-5"),
    {...entry("broken","x"),status:"error"},
    {...entry("offline","x"),status:"unavailable"},
    {...entry("disabled","x"),enabled:false},
    entry("no-access","x"), entry("locked","z"), entry("empty")
  ];
  entries[3].models.push({id:"hidden",isSelectable:false}, {id:"premium",metadata:{requiresUpgrade:true}});
  const available=new Set(entries.map(e=>e.provider));
  available.delete("no-access");
  const chat = chatProviders(entries,available,(id,model)=>id==="locked"||model==="default");
  assert.deepEqual(chat.map(p=>p.id),["cursor","gemini","codex","claude"]);
  assert.deepEqual(chat.map(p=>p.models.map(m=>m.id)),[
    ["composer-2.5"],["gemini-4-neon-high","gemini-helium-low"],
    ["gpt-6-astra","gpt-6-luna"],["claude-opus-5","claude-haiku-5-5"]
  ]);
  const result=availableProviders(entries,available,(id,model)=>id==="locked"||model==="default");
  assert.deepEqual(result.map(p=>p.id),["claude","codex","gemini","cursor"]);
  assert.deepEqual(result.map(p=>p.models[0].id),["claude-haiku-5-5","gpt-6-luna","gemini-helium-low","composer-2.5"]);
  assert.equal(result[0].models.length,2);
  assert.equal(result[3].models.length,1);
  assert.deepEqual(availableProviders(entries,new Set(),()=>false),[]);
});

test("new chat shows one model per provider up front and preserves every option", () => {
  const rows = ["Claude/Opus","Claude/Haiku","Codex/Astra","Codex/Luna","Cursor/Auto"].map(label=>{
    const [provider,model] = label.split("/");
    return {provider,model,label:provider+" · "+model};
  });
  assert.deepEqual(chatChoices(rows,"",""),[rows[0],rows[2],rows[4],rows[1],rows[3]]);
  assert.deepEqual(chatChoices(rows,"Codex",""),rows.slice(2,4));
  assert.deepEqual(chatChoices(rows,""," astrA codex "),[rows[2]]);
  assert.deepEqual(chatChoices(rows,"Claude","astra"),[]);
  assert.deepEqual(chatChoices([],"",""),[]);
});

test("the faster switch picks a measured quick model, then the lightest", () => {
  const model=(provider,id)=>({provider,model:id,label:id});
  const luna=model("codex","gpt-6-luna"), sonnet=model("claude","claude-sonnet-5-6"), other=model("x","y");
  assert.deepEqual(quickModel([luna,sonnet]),{...sonnet,thinking:"low"});
  assert.deepEqual(quickModel([other,luna]),{...luna,thinking:"low"});
  assert.deepEqual(quickModel([other]),{...other,thinking:null});
  assert.equal(quickModel([]),null);
});

test("the rabbit changes the model per question and finds its way back", () => {
  const opus={model:"opus",thinking:"medium"}, quick={model:"sonnet",thinking:"low"};
  const plan=(over)=>planModel({fast:false,now:opus,quick,back:null,picked:"",...over});
  assert.deepEqual(plan({fast:true}),{to:quick,back:opus});
  assert.deepEqual(plan({fast:true,now:quick,back:opus}),{to:null,back:opus});
  assert.deepEqual(plan({now:quick,back:opus}),{to:opus,back:null});
  assert.deepEqual(plan({now:{model:"haiku",thinking:null},back:opus}),{to:null,back:null});
  assert.deepEqual(plan({fast:true,quick:null}),{to:null,back:null});
  assert.deepEqual(plan({now:quick,picked:"opus"}),{to:{model:"opus",thinking:null},back:null});
});

test("after the cache is gone the side chat starts over on the light model", () => {
  const quick={model:"claude-sonnet-5-6",thinking:"low"}, high={model:"claude-sonnet-5-6",thinking:"high"}, light={model:"claude-haiku-5-5",thinking:null}, opus={model:"opus",thinking:"medium"};
  const plan=(over)=>planModel({fast:true,now:high,quick,back:null,picked:"",light,cold:true,...over});
  assert.deepEqual(plan({}),{to:quick,back:light});
  assert.deepEqual(plan({cold:false}),{to:null,back:null});
  assert.deepEqual(plan({now:quick,back:opus}),{to:null,back:light});
  assert.deepEqual(plan({fast:false,now:quick,back:opus}),{to:light,back:null});
  assert.deepEqual(plan({fast:false,picked:"claude-sonnet-5-6"}),{to:quick,back:null});
  assert.deepEqual(plan({fast:false,now:opus,picked:"opus"}),{to:null,back:null});
  // The rabbit goes off in the next question, while the chat is still warm.
  assert.deepEqual(plan({fast:false,cold:false,now:quick,back:light}),{to:light,back:null});
  assert.deepEqual(plan({fast:false,cold:false,now:quick,back:{...light,thinking:"off"}}),{to:light,back:null});
  assert.equal(quickModel([{provider:"claude",model:light.model,label:"H"}]).thinking,null);
  assert.deepEqual(lightModel([{provider:"claude",model:"claude-haiku-5-5",label:"H"}]),light);
});
