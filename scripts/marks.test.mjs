import { test } from "node:test";
import assert from "node:assert/strict";
import { SERVICE_GROUPS, BRANDS } from "../shared/brands.ts";
import { topics } from "../shared/topics.ts";
import { markBox, markPalette, themeSvg } from "../client/marks.ts";
import { findSvgIconProblem } from "../node_modules/@getpaseo/plugin/dist/icons.js";

test("Every service has one primary group and two valid SVG variants", () => {
  const slugs = Object.values(SERVICE_GROUPS).flat();
  assert.deepEqual(slugs.sort(), Object.keys(BRANDS).sort());
  for (const {svg} of Object.values(BRANDS)) {
    assert.equal(findSvgIconProblem(svg),null);
    assert.equal(findSvgIconProblem(themeSvg(svg)),null);
  }
});
test("All glyphs fit each tile at sidebar and picker sizes", () => {
  for (const name of [...Object.keys(BRANDS),...topics.map(t=>t.icon)]) {
    for(const size of [16,24,28]){
      const {x,y,width}=markBox(name,size,!!BRANDS[name]);
      assert.ok(Math.max(Math.abs(x),Math.abs(y))*2+width<=size,name);
    }
  }
});
function luminance(hex){
 const v=hex.match(/[a-f0-9]{2}/gi).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
 return .2126*v[0]+.7152*v[1]+.0722*v[2];
}
test("Light and dark symbol contrast",()=>{
 for(const [surface0,foreground] of [["#fafafa","#242423"],["#1b1a19","#f1efed"]]){
  for(const {name,hue} of [...Object.entries(BRANDS).map(([name,b])=>({name,hue:b.svg.match(/fill="(#[a-f0-9]{6})"/i)?.[1]})),...topics.map(t=>({name:t.icon,hue:t.color}))]){
   const {tile,ink}=markPalette({surface0,foreground},name,hue);
   const a=luminance(tile),b=luminance(ink);
   assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,name);
  }
 }
});
import { findMarks } from "../client/findMarks.ts";
test("Logo search supports common tool names, Korean aliases and category filters", () => {
  for (const [query,id] of [["C++","cplusplus"],["파이썬","python"],["토치","pytorch"],["CUDA","nvidia"],["HTML5","html5"],["클로드","claude"],["OpenAI","openai"]]) {
    assert.ok(findMarks(SERVICE_GROUPS,BRANDS,"",query).includes(id),query);
  }
  assert.ok(!findMarks(SERVICE_GROUPS,BRANDS,"언어","CUDA").includes("nvidia"));
});
test("Logos that forbid other colors keep the original file", () => {
  assert.deepEqual(Object.keys(BRANDS).filter(k=>BRANDS[k].own).sort(), ["dify","sass","tauri","vuedotjs"]);
  for (const k of ["dify","sass","tauri","vuedotjs"]) assert.ok(!BRANDS[k].svg.includes("currentColor") && /viewBox=/.test(BRANDS[k].svg), k);
});
