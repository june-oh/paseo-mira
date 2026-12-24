import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { PluginAttachmentItemSchema } from "@getpaseo/plugin";
import { lastAnswer, parts, plain, start } from "../shared/reply.ts";
registerHooks({ resolve: (name, context, next) => next(name === "./reply" ? "./reply.ts" : name, context) });
const { answerItem, replyItem } = await import("../shared/replySource.ts");

test("A message splits into the parts you would answer", () => {
  assert.deepEqual(parts("# 결과\n첫 줄\n이어진 줄\n\n- 하나\n- 둘\n  더\n\n| 이름 | 값 |\n| --- | --- |\n| a | 1 |\n\n---\n1. 끝"),
    ["결과", "첫 줄 이어진 줄", "하나", "둘 더", "이름 · 값", "a · 1", "끝"]);
});
test("Code and cards show one line, and pictures show none", () => {
  assert.deepEqual(parts("앞\n```js\nconst a = 1\nb()\n```\n```ui\n$x = 1\nCard(\"남은 \\\"일\\\"\", [Text(\"a\")])\n```\n```app\n<p>x</p>\n```\n\n![Image](file:///C:/a.png)"),
    ["앞", "const a = 1 …", "남은 \"일\""]);
  assert.deepEqual(parts("\n\n![Image](a.png)"), []);
  assert.deepEqual(parts("```\n끝나지 않은"), ["끝나지 않은"]);
});
test("A reply is a short attachment without link addresses", () => {
  const item = replyItem(start("[서버](http://localhost:4310/)\n\n" + "가".repeat(900)), false, "h", "a");
  assert.ok(item.title.startsWith("서버 가가") && Array.from(item.title).length === 80);
  assert.ok(item.text.endsWith("> " + item.title) && item.text.includes("your earlier answer"));
  assert.ok(PluginAttachmentItemSchema.safeParse(item).success);
  assert.notEqual(item.id, replyItem("서버", true, "h", "a").id);
  assert.equal(plain("**굵게** `코드` [링크](https://a.b)"), "굵게 코드 링크");
});
test("An answer from another chat brings its text", () => {
  const item = answerItem("가".repeat(5000), "빵집", "a");
  assert.ok(PluginAttachmentItemSchema.safeParse(item).success && item.text.length < 4100 && item.title === "빵집");
});
test("A tap quotes the last answer, not the notes before it", () => {
  const say = (text, type = "assistant_message") => ({ item: { type, text } });
  assert.equal(lastAnswer([say("찾아볼게요"), { item: { type: "tool_call" } }, say("# 결과\n됐어요"), say("다음", "user_message")]), "# 결과\n됐어요");
  assert.equal(lastAnswer([say("질문", "user_message")]), null);
});
