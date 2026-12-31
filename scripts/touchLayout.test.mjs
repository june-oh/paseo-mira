import test from "node:test";
import assert from "node:assert/strict";
import { iPadLayout, touchLayout } from "../client/touchLayout.ts";

test("wide tablets keep touch controls, desktop keeps its own controls", t => {
  for (const platform of ["ios","android"]) assert.ok(touchLayout({ platform, compact:false }));
  assert.ok(touchLayout({ platform:"web", compact:true }));
  const web = { platform:"web", compact:false };
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => original ? Object.defineProperty(globalThis, "navigator", original) : delete globalThis.navigator);
  const fake = { userAgent:"Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints:0 };
  Object.defineProperty(globalThis, "navigator", { value:fake, configurable:true });
  assert.equal(touchLayout(web), false);
  assert.equal(iPadLayout(web), false);
  fake.maxTouchPoints = 5;
  assert.equal(touchLayout(web), true);
  assert.equal(iPadLayout(web), true);
});

test("independent lists and shortcuts only apply to wide Apple touch layouts", () => {
  assert.equal(iPadLayout({platform:"ios", compact:false}), true);
  assert.equal(iPadLayout({platform:"ios", compact:true}), false);
  assert.equal(iPadLayout({platform:"android", compact:false}), false);
});
