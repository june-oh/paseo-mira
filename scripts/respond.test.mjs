import {test} from "node:test";
import assert from "node:assert/strict";
import {actionsOf, answered, answerOf, decision, describe, headline, plainLine, questionsOf} from "../shared/respond.ts";
import {seenChats} from "../server/questions.ts";
import {activityOf} from "../client/activity.ts";

const ask = (extra) => ({id: "r", kind: "tool", name: "Bash", ...extra});

test("an approval shows the whole request", () => {
  const long = "echo " + "x".repeat(5000);
  assert.equal(describe(ask({detail: {type: "shell", command: long, cwd: "/web"}})).body, long + "\n/web");
  assert.equal(describe(ask({detail: {type: "edit", filePath: "a.ts", oldString: "a\nb", newString: "c"}})).body, "a.ts\n- a\n- b\n+ c");
  assert.match(describe(ask({name: "mcp__x", detail: {type: "unknown"}, input: {to: "someone"}})).body, /"to": "someone"/);
  const plan = describe(ask({kind: "plan", input: {plan: "# Plan"}}));
  assert.deepEqual([plan.body, plan.markdown], ["# Plan", true]);
});

test("a closed row shows one line", () => {
  assert.equal(headline(ask({title: "Run", detail: {type: "shell", command: "npm install sharp\nnpm test"}})), "npm install sharp");
  assert.equal(headline(ask({title: "Send mail", input: {to: "a"}})), "Send mail");
  assert.equal(headline(ask({kind: "question", input: {questions: [{question: "When?", header: "W", options: []}]}})), "When?");
  assert.equal(plainLine("```js\nx\n```\n\n## **Done**: see [the file](a.md)\nmore"), "Done: see the file");
  assert.equal(plainLine("| a | b |\n|---|---|\n- `ok`"), "ok");
  assert.equal(plainLine(""), "");
});

test("answers match Paseo's own cards", () => {
  const [deny, allow] = actionsOf(ask());
  assert.deepEqual(decision(allow), {behavior: "allow", selectedActionId: "accept"});
  assert.deepEqual(decision(deny), {behavior: "deny", selectedActionId: "reject", message: "Denied by user"});
  assert.deepEqual(actionsOf(ask({actions: [{id: "go", label: "Go", behavior: "allow", variant: "primary"}]})), [{id: "go", label: "Go", behavior: "allow", primary: true}]);
});

test("questions collect picks and typed text", () => {
  const request = ask({kind: "question", input: {keep: 1, questions: [
    {question: "When?", header: "W", options: [{label: "A"}, {label: "B"}], allowOther: true},
    {question: "Which?", header: "X", options: [{label: "C"}, {label: "D"}], multiSelect: true, allowOther: true}]}});
  const questions = questionsOf(request);
  assert.equal(answered(questions, {0: [1]}, {}), false);
  assert.equal(answered(questions, {0: [1]}, {1: " "}), false);
  assert.equal(answered(questions, {0: [1], 1: [0, 1]}, {}), true);
  assert.deepEqual(answerOf(request, questions, {0: [1], 1: [0, 1]}, {1: "E"}), {behavior: "allow", updatedInput: {...request.input, answers: {W: "B", "When?": "B", X: "C, D, E", "Which?": "C, D, E"}}});
  assert.equal(answerOf(request, questions, {0: []}, {0: "later"}).updatedInput.answers.W, "later");
  assert.equal(questionsOf(ask({input: {questions: [{question: 1}]}})), null);
});

test("seen hides a completed chat until it does something new", () => {
  const chat = {status: "idle", background: false, parentAgentId: null, requiresAttention: true, attentionReason: "finished"};
  assert.equal(activityOf(chat, "seen"), null);
  assert.equal(activityOf(chat), "finished");
  const seen = seenChats();
  assert.equal(seen.update("a", "1", "1"), true);
  assert.equal(seen.update("a", "1", "1"), false);
  assert.deepEqual(seen.snapshot(), ["a"]);
  assert.equal(seen.update("a", "1", "2"), true);
  assert.deepEqual(seen.snapshot(), []);
  assert.equal(activityOf({...chat, attentionReason: "error"}, "seen"), "error");
});
