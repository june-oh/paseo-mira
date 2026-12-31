import { test } from "node:test";
import assert from "node:assert/strict";
import { replyPrompt } from "../shared/followup.ts";
import { noticeOf, checkOff, noticeTracker } from "../server/seen.ts";
import { activityOf } from "../client/activity.ts";

const form = body => '준비됐어요.\n\n```ui\nCard("다음 영상의 방향", [' + body + '])\n```';
test("final choice cards and send actions show the card title without evaluating code", () => {
 for (const action of ['Form([Radio($scene, ["A", "B"])])', 'Decision([], [])', 'Button("Yes", Send("Go"))']) {
  assert.equal(replyPrompt(form(action)), "다음 영상의 방향");
 }
 assert.equal(replyPrompt(form('Button("Copy", Copy("Form("))')), null);
 assert.equal(replyPrompt(form('Text("What now?")')), null);
});
test("direct prompts and explicit requests in the supported languages", () => {
 for (const line of ["어느 쪽으로 할까요?", "버전을 골라 주세요.", "A와 B 중 하나를 선택해 주세요.", "답변 부탁드립니다.", "Which color should I use?", "Please choose a date.", "どちらにしますか？", "请选择一个版本。"]) {
  assert.equal(replyPrompt("Draft ready. " + line), line);
 }
});
test("code, quotes, answered questions and ordinary completions stay out", () => {
 for (const text of ["완료했습니다.", "> Which one?", "## Why?", "Example: Which one?", "What next? Nothing left.", "See [docs](https://example.org/q?)", "```js\nconfirm('OK?')\n```", "선택해 주셔서 감사합니다."]) assert.equal(replyPrompt(text), null, text);
});
test("optional Korean sign-offs leave real requests and choices intact", () => {
 const closing = "네, 천천히 해 보시고 수정할 부분이나 필요한 거 있으면 바로 말씀해 주세요!";
 for (const text of [closing, "더 필요한 게 있으면 알려주세요.", "궁금하신 점이 있으시면 언제든 편하게 말씀해 주세요~", "추가 질문이 있으면 말씀해 줘."]) {
  assert.equal(replyPrompt(text), null, text);
 }
 for (const text of ["오류가 있으면 로그를 보내 주세요.", "필요한 게 있으면 파일 이름을 알려 주세요.", "날짜를 골라 주세요, 궁금한 점이 있으면 말씀해 주세요."]) {
  assert.equal(replyPrompt(text), text);
 }
 assert.equal(replyPrompt(form("Form([])") + "\n" + closing), "다음 영상의 방향");
});
const idle = {id:"abc",status:"idle",lastUserMessageAt:"t1",metadata:{miraFollowUp:{sent:"t1",turn:"one"}}};
test("opening a chat preserves the request but a new user message clears it", () => {
 assert.equal(noticeOf(idle),"ask:one");
 assert.equal(noticeOf({...idle,lastUserMessageAt:"t2"}),null);
 assert.equal(noticeOf({...idle,labels:{mira:"btw"}}),null);
 assert.equal(activityOf(idle,"followup"),"followup");
 assert.equal(activityOf({...idle,status:"running"},"followup"),"running");
 assert.equal(activityOf({...idle,background:true},"followup"),null);
 assert.equal(activityOf({...idle,requiresAttention:true,attentionReason:"permission"},"followup"),"permission");
 assert.equal(activityOf({...idle,labels:{mira:"btw"}},"followup"),null);
});
test("bulk completion and stale dismissals cannot clear a different request", () => {
 const agent={...idle,requiresAttention:true,attentionReason:"finished",attentionTimestamp:"done"};
 assert.deepEqual(checkOff({},[agent],[{id:"abc",at:"done"}]),{});
 const marks=checkOff({},[agent],[{id:"abc",at:"ask:one"}]);
 const tracker=noticeTracker(); tracker.update("abc",noticeOf(idle));
 assert.deepEqual(tracker.seen(marks),["abc"]);
 assert.equal(activityOf(agent,"seen"),null);
 tracker.update("abc","ask:two");
 assert.deepEqual(tracker.seen(marks),[]);
});

test("a question followed by options and a form without a title are requests", () => {
 assert.equal(replyPrompt("어느 쪽이 좋으세요?\nA. 기존 안\nB. 새 안"), "어느 쪽이 좋으세요?");
 assert.equal(replyPrompt('```ui\nForm([Input($name)])\n```'), "");
 assert.equal(replyPrompt("완료했어요. 필요하시면 추가로 정리할게요."), null);
});
