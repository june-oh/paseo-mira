import { test } from "node:test";
import assert from "node:assert/strict";
import { answerStart, parts, plain, withQuote } from "../shared/reply.ts";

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
test("A quote goes after the draft and leaves an empty line", () => {
  assert.equal(withQuote("", "안녕"), "> 안녕\n\n");
  assert.equal(withQuote("쓰던 글\n", "a\nb"), "쓰던 글\n\n> a b\n\n");
  assert.equal(Array.from(withQuote("", "가".repeat(900))).length, 80 + 4);
  assert.equal(withQuote("", "[서버](http://localhost:4310/)"), "> 서버\n\n");
  assert.equal(plain("**굵게** `코드` [링크](https://a.b)"), "굵게 코드 링크");
});
test("A tap quotes the last answer, not the notes before it", () => {
  const say = (text, type = "assistant_message") => ({ item: { type, text } });
  assert.equal(answerStart([say("찾아볼게요"), { item: { type: "tool_call" } }, say("# 결과\n됐어요"), say("다음", "user_message")]), "결과 됐어요");
  assert.equal(answerStart([say("질문", "user_message")]), null);
});
