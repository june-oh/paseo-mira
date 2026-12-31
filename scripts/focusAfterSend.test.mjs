import test from "node:test";
import assert from "node:assert/strict";
import { sentFocus } from "../client/focusAfterSend.ts";

test("empty draft after active typing restores once without a running event", () => {
  const step = sentFocus();
  assert.equal(step(true,false,true), false);
  assert.equal(step(true,true,true), false);
  assert.equal(step(true,false,true), true);
  assert.equal(step(true,false,true), false);
});
test("leaving the tab or clearing with software keyboard cancels restoration", () => {
  for (const edge of [[false,false,true],[true,false,false]]) {
    const step = sentFocus();
    step(true,true,true);
    assert.equal(step(...edge),false);
    assert.equal(step(true,false,true),false);
  }
});
test("a dismissed software keyboard does not permanently disarm subsequent hardware typing", () => {
  const step = sentFocus();
  step(true,true,false);
  assert.equal(step(true,false,true),true);
});
import ts from "typescript";
import { readFileSync } from "node:fs";
import { erasedDrafts } from "../client/focusAfterSend.ts";

test("native send observer respects software keyboard, focus changes and disconnection", async () => {
  const source = readFileSync(new URL("../client/focusOnReturn.tsx", import.meta.url), "utf8");
  const {outputText} = ts.transpileModule(source, {compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022
  }});
  for (const scenario of ["send","queued","onscreen","hiding","offscreen","accessory","hide only","detach","short turn","retry","new draft","other input","clear"]) {
    const slots = [], listeners = {}, exports = {};
    let index, timer, calls = 0, height = 0, running = scenario !== "send";
    const composer = {prompt:"text", async focus(){ calls++; if(scenario==="retry" && calls===1) throw new Error("native busy"); }};
    const modules = {
      "./focusAfterSend": {sentFocus, erasedDrafts},
      "@getpaseo/plugin/client": {useComposers:()=>[composer], useAgent:()=>running},
      "react-native": {
        Dimensions:{get:()=>({height:900})},
        AppState:{currentState:"active",addEventListener:()=>({remove(){}})},
        TextInput:{State:{currentlyFocusedInput:()=>scenario === "other input"}},
        Keyboard:{
          metrics:()=>({height,screenY:scenario==="offscreen"?900:scenario==="accessory"?852:900-height}),
          addListener(name, fn){listeners[name]=fn; return {remove:()=>delete listeners[name]};}
        }
      },
      react:{
        useRef(value){return slots[index++] ??= {current:value};},
        useEffect(effect,deps){
          const i=index++, old=slots[i];
          if(old && deps.every((v,j)=>v===old.deps[j])) return;
          old?.cleanup?.();
          slots[i]={deps,cleanup:effect()};
        }
      }
    };
    new Function("exports","require","setTimeout","clearTimeout",outputText+"\nexports.run=RestoreAfterSend;")(
      exports,name=>modules[name]??{},fn=>(timer=fn),()=>{timer=null;}
    );
    function render(){ index=0; exports.run({agentId:"test"}); }
    const unmount=()=>slots.forEach(slot=>slot.cleanup?.());
    render();
    if(["onscreen","offscreen","accessory"].includes(scenario)) height=312;
    if(scenario==="hiding") listeners.keyboardDidShow({endCoordinates:{height:312,screenY:588}});
    if(scenario==="clear") erasedDrafts.add(composer);
    composer.prompt="";
    render();
    if(scenario!=="send") running=true;
    render();
    if(["hiding","hide only","offscreen","accessory"].includes(scenario)){
      const event={startCoordinates:{height:312},endCoordinates:{height:312,screenY:900}};
      listeners.keyboardWillChangeFrame?.(event);
      listeners.keyboardWillHide(event);
    }
    if(scenario==="new draft"){composer.prompt="new";render();}
    if(scenario==="detach") unmount();
    if(scenario==="short turn"){running=false; render();}
    timer?.();
    await Promise.resolve();
    if(scenario==="retry") timer?.();
    assert.equal(calls, scenario==="retry"?2:["send","queued","short turn","hide only","offscreen","accessory"].includes(scenario)?1:0, scenario);
    if(scenario!=="detach") unmount();
    assert.deepEqual(listeners,{});
  }
});
