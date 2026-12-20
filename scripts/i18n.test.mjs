import { test } from "node:test";
import assert from "node:assert/strict";
import { defineTranslations, PluginTranslationRuntime } from "../node_modules/@getpaseo/plugin/dist/client/translations.js";
import en from "../client/locales/en.ts";
import ko from "../client/locales/ko.ts";
import ja from "../client/locales/ja.ts";
import zh from "../client/locales/zh-CN.ts";
import { findMarks } from "../client/findMarks.ts";
import { topicFor } from "../shared/topics.ts";
import { SERVICE_GROUPS, BRANDS } from "../shared/brands.ts";

const resources = { en, ko, ja, "zh-CN": zh };
const messages = defineTranslations({ resources });

test("Translations cover English keys and variables", () => {
  for (const catalog of Object.values(resources)) {
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(en).sort());
    assert.ok(Object.values(catalog).every(text => text.trim()));
  }
});

test("Connected clients keep separate locales and resolve existing labels again", () => {
  let locale = "ko-KR", notify;
  const first = new PluginTranslationRuntime({ getLocale: () => locale, subscribe(fn) { notify = fn; return () => {}; } });
  const other = new PluginTranslationRuntime({ getLocale: () => "zh-CN", subscribe: () => () => {} });
  const label = messages.message("workspaces");
  assert.equal(first.resolve(label), "워크스페이스");
  assert.equal(other.resolve(label), "工作区");
  locale = "ja"; notify();
  assert.equal(first.resolve(label), "ワークスペース");
  assert.equal(other.resolve(label), "工作区");
  assert.equal(first.t(messages,"current",{days:7}), "現在の設定 · 7日");
  locale = "fr"; notify();
  assert.equal(first.resolve(label), "Workspaces");
  first.dispose(); other.dispose();
});

test("Localized category search and topic matching keep shared keys", () => {
  for (const catalog of [en,ko,ja,zh]) {
    const ids = findMarks(SERVICE_GROUPS, BRANDS, "", catalog.languages, name => name === "언어" ? catalog.languages : name);
    assert.ok(ids.includes("python"));
  }
  for (const name of ["Weekly report","주간보고","週報","周报"]) assert.equal(topicFor(name)?.name, "주간보고");
});
