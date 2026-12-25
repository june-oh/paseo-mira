import { test } from "node:test";
import assert from "node:assert/strict";
import { LOGO_TABS, WORK_GROUPS, WORK_TAB, onePerDrawing, tabOf } from "../shared/iconTabs.ts";
import { SERVICE_GROUPS } from "../shared/brands.ts";
import { tasks } from "../shared/tasks.ts";
import { topics } from "../shared/topics.ts";

test("Each logo group is in one capsule", () => {
  assert.deepEqual(Object.values(LOGO_TABS).flat().sort(), Object.keys(SERVICE_GROUPS).sort());
});
test("Each topic and category is in one work group", () => {
  assert.deepEqual(Object.values(WORK_GROUPS).flat().sort(), [...topics.map(t => "topic:" + t.name), ...tasks.map(t => "cat:" + t[0])].sort());
});
test("The picker opens on the capsule of the icon in use", () => {
  assert.equal(tabOf("brand:vuedotjs", SERVICE_GROUPS), "개발");
  assert.equal(tabOf("brand:Claude", SERVICE_GROUPS), "AI");
  for (const icon of [null, "cat:배포", "topic:생일", "brand:unknown"]) assert.equal(tabOf(icon, SERVICE_GROUPS), WORK_TAB);
});
test("A drawing shows once, and the icon in use keeps its place", () => {
  const drawing = key => key[0];
  assert.deepEqual(onePerDrawing(["a1", "b1", "a2"], drawing, null), ["a1", "b1"]);
  assert.deepEqual(onePerDrawing(["a1", "b1", "a2"], drawing, "a2"), ["a2", "b1"]);
});
