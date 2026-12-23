import { test } from "node:test";
import assert from "node:assert/strict";
import { topicFor } from "../shared/topics.ts";
import { taskKey } from "../shared/tasks.ts";

for (const [title,icon] of [
  ["위변조 탐지 작업 주간보고 정리","ClipboardList"],
  ["문서 위변조 탐지","FileSearch"],
  ["음성 받아쓰기","AudioLines"],
  ["TTS 비교","AudioLines"],
  ["연구 논문 검토","Microscope"],
  ["업무 기록 정리","FileText"],
  ["추천서","FilePenLine"],
  ["생일 초대장","Cake"],
  ["자동차보험 고객 여정","Car"],
  ["사내 프로젝트","FolderKanban"]
]) test(title,()=>assert.equal(topicFor(title)?.icon,icon));

test("a title tag names its category in any language", () => {
  assert.equal(taskKey("모니터링"), "모니터링");
  assert.equal(taskKey("Monitoring"), "모니터링");
  assert.equal(taskKey("문서"), "문서");
  assert.equal(taskKey("Plugin 개발"), undefined);
});
