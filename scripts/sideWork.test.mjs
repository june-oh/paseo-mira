import {test} from "node:test";
import assert from "node:assert/strict";
import {sideDraft} from "../shared/sideDraft.ts";
import {recentByMessage} from "../client/activity.ts";

test("transfer a bounded editable excerpt with no tool results or reasoning", () => {
 const items = [
   {type:"user_message",text:"Can you check?"},
   {type:"tool_call",text:"internal"},
   {type:"reasoning",text:"internal"},
   {type:"plugin",text:"internal"},
   {type:"assistant_message",text:"Ready."}
 ];
 assert.equal(sideDraft(items),"Q: Can you check?\n\nA: Ready.");
 const long = Array.from({length:10},(_,i)=>({type:"user_message",text:String(i)+"x".repeat(5000)}));
 const draft = sideDraft(long);
 assert.ok(draft.startsWith("Q: 2"));
 assert.equal(draft.split("\n\n").length,8);
 assert.ok(draft.endsWith("…"));
});
test("side chats sort by user send time beside ordinary chats", () => {
 const row = (id)=>({key:id,id});
 const groups = [{key:"project",items:[row("first"),row("last")]},{key:"side",items:[row("btw")]}];
 const sent = new Map([["first","2026-12-01T09:00:00Z"],["btw","2026-12-01T08:00:00Z"],["last","2026-12-01T07:00:00Z"]]);
 assert.deepEqual(recentByMessage(groups,sent).folders.map(f=>f.key),["project","side","project"]);
});
