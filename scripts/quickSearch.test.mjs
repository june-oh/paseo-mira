import {test} from "node:test";
import assert from "node:assert/strict";
import {searchKey, titleRank} from "../client/quickSearch.ts";

test("match display and directory names, ignore case, spacing and width", () => {
  const q = searchKey(" Ｍira ");
  assert.equal(titleRank(q, "Other", "MIRA"), 3);
  assert.equal(titleRank(q, "Mira review"), 2);
  assert.equal(titleRank(q, "Review Mira"), 1);
  assert.equal(titleRank(searchKey("딴질문"), "딴 질문"), 3);
  assert.equal(titleRank("", "Mira"), 0);
  assert.equal(titleRank(q, null, "Other"), 0);
});

import {activityOf, separateDelegated} from "../client/activity.ts";
import {delegated} from "../shared/delegated.ts";

test("only unfollowed delegated chats fold, including in a child-only workspace", () => {
  const chats = [{id:"manual"}, {id:"child"}, {id:"started"}, {id:"side"}];
  const sent = new Set(["started"]);
  const ids = new Set(chats.filter(a => delegated({labels:{
    "paseo.parent-agent-id": a.id === "manual" ? "" : "parent",
    mira: a.id === "side" ? "btw" : ""
  }}) && !sent.has(a.id)).map(a => a.id));
  const groups = separateDelegated([{key:"a",items:chats}],ids);
  assert.deepEqual(groups.own[0].items.map(a => a.id), ["manual","started","side"]);
  assert.equal(groups.count,1);
  assert.equal(separateDelegated(groups.made, ids).own.length,0);
});

test("explicit Paseo children retain their own permissions, questions and work states", () => {
  const a = {status:"running",parentAgentId:"parent",labels:{"paseo.parent-agent-id":"parent"}};
  assert.equal(activityOf(a),"running");
  assert.equal(activityOf(a,"permission"),"permission");
  assert.equal(activityOf(a,"question"),"question");
  assert.equal(activityOf({...a,status:"idle"},"helpers"),"waiting");
  assert.equal(activityOf({...a,labels:{}}),null);
});

import {destinationRank} from "../client/quickSearch.ts";
test("destinations match sidebar names first, then paths, and show all before typing", () => {
  const ws = {title:"프로젝트 미라",name:"Mira UI",directory:"F:/plugins/mira-ui"};
  assert.equal(destinationRank("",ws),1);
  assert.equal(destinationRank(searchKey("프로젝트미라"),ws),4);
  assert.equal(destinationRank(searchKey("ＭＩＲＡui"),ws),4);
  assert.equal(destinationRank("plugins",ws),1);
  assert.equal(destinationRank("other",ws),0);
});
