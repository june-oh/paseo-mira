import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { newSideWorkspace } from "../server/newSideWorkspace.ts";

test("a repeated display name never selects an existing folder or escapes the workspace root", async () => {
  const home = await mkdtemp(join(tmpdir(), "mira-space-"));
  try {
    const title = "../Demo / Q4";
    const first = await newSideWorkspace(title,async () => "w1",home);
    const second = await newSideWorkspace(title,async () => "w2",home);
    assert.equal(first.title,title);
    assert.equal(first.id,"w1");
    assert.notEqual(first.path,second.path);
    assert.equal(dirname(first.path),join(home,"mira-workspaces"));
  } finally {
    await rm(home,{recursive:true,force:true});
  }
});
