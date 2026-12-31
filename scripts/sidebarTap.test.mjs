import test from "node:test";
import assert from "node:assert/strict";
import { sidebarTap } from "../client/sidebarTap.ts";

const event = (pageX=30,pageY=40,timestamp=30,count=1) => ({
  nativeEvent:{pageX,pageY,timestamp,touches:Array(count)}
});
test("dismiss after a tap, but never blur a newly focused field", () => {
  let calls=0, run;
  let input={blur(){ calls++; }};
  const {handlers:h}=sidebarTap(()=>input, cb=>{run=cb;});
  h.onTouchStart(event());
  h.onTouchEnd(event(34,39,150,0));
  assert.equal(calls,0);
  run();
  assert.equal(calls,1);
  h.onTouchStart(event());
  h.onTouchEnd(event());
  input={blur(){calls++;}};
  run();
  assert.equal(calls,1);
});
test("keep input on toolbar taps, drag reversals, swipes, holds, multitouch and cancellation", () => {
  const {handlers:h,cancel}=sidebarTap(()=>({blur(){}}),()=>assert.fail("unexpected dismissal"));
  for (const stop of [cancel,h.onTouchCancel,()=>h.onTouchMove(event(100)),()=>h.onTouchMove(event(30,60)),()=>h.onTouchMove(event(30,40,100,2))]) {
    h.onTouchStart(event()); stop(); h.onTouchEnd(event());
  }
  h.onTouchStart(event()); h.onTouchEnd(event(30,40,700,0));
  h.onTouchStart(event()); h.onTouchEnd(event(45,40,100,0));
});
