import { test } from "node:test";
import assert from "node:assert/strict";
import { safeSpace, safeMember, spaceStamp } from "../client/cleanerRules.ts";

const space = { id:"w", name:"Shop", workspaceKind:"directory", status:"done", workspaceDirectory:"/demo" };
test("bulk cleanup skips managed worktrees, busy workspaces and the side chat workspace", () => {
  assert.ok(safeSpace(space));
  for(const patch of [{workspaceKind:"worktree"},{workspaceKind:"checkout"},{status:"running"},{status:"attention"},
    {waitingOn:1},{archivingAt:"now"},{background:true},{metadata:{mira:"btw"}}]) assert.equal(safeSpace({...space,...patch}),false);
});
test("a new message or a pin change invalidates the selection", () => {
  for(const patch of [{lastUserMessageAt:"today"},{updatedAt:"now"},{pinnedAt:"t"},{activityAt:"next"},{title:"new"}])
    assert.notEqual(spaceStamp(space),spaceStamp({...space,...patch}));
});
test("a busy or unanswered member protects the whole workspace", () => {
  const tab = {status:"idle",pendingPermissions:[]};
  assert.ok(safeMember(tab));
  for(const patch of [{status:"running"},{activeTurn:{}},{waitingOn:1},{nextTurnPending:true},{backgroundWork:{count:1}},
    {pendingPermissions:[{}]},{requiresAttention:true},{metadata:{miraFollowUp:{}}}]) assert.equal(safeMember({...tab,...patch}),false);
});
