import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
registerHooks({ resolve: (name, context, next) => next(name === "../shared/findFiles" ? "../shared/findFiles.ts" : name, context) });
const { answerText, existing, tabPath } = await import("../server/files.ts");
const { findFiles } = await import("../shared/findFiles.ts");

test("Finds pages and pictures in links, code, plain text and cards", () => {
  assert.deepEqual(findFiles("[시안](dist/a.html) `F:/내 폴더/화면 1.png` and ./b.jpg."), ["dist/a.html", "F:/내 폴더/화면 1.png", "./b.jpg"]);
  assert.deepEqual(findFiles("```ui\nCard(\"x\", [Image(\"shots/one.png\"), File(\"out/page.html\", 3)])\n```"), ["shots/one.png", "out/page.html"]);
  assert.deepEqual(findFiles("[a](a.html) and a.html and ./a.html"), ["a.html"]);
  assert.deepEqual(findFiles("[a](<F:/a b/c.html>) [b](file:///F:/a%20b/d.png)"), ["F:/a b/c.html", "F:/a b/d.png"]);
});
test("Leaves web addresses, other files and other computers alone", () => {
  assert.deepEqual(findFiles("https://example.com/a.html [x](https://example.com/b.png) app.tsx README.md"), []);
  assert.deepEqual(findFiles("`\\\\pc\\share\\a.png` [b](//pc/share/a.html) [c](file://///pc/a.png) [d](%5C%5Cpc%5Ca.png)"), []);
});
test("Reads only the answer above the button", () => {
  const item = (type, text) => ({ item: { type, text } });
  assert.equal(answerText([item("assistant_message", "old"), item("user_message", "q"), item("assistant_message", "note"), item("tool_call"), item("assistant_message", "new"), item("plugin")]), "new");
  assert.equal(answerText([item("assistant_message", "old"), item("user_message", "q")]), "");
});
test("Lists only files that exist, once, with the path Paseo uses for its tab and the whole path", async () => {
  const root = mkdtempSync(join(tmpdir(), "mira-files-"));
  try {
    mkdirSync(join(root, "ws", "out"), { recursive: true });
    mkdirSync(join(root, "ws", "folder.png"));
    writeFileSync(join(root, "ws", "out", "한 글.html"), ""); writeFileSync(join(root, "b.png"), "");
    const ws = join(root, "ws"), outside = join(root, "b.png").replace(/\\/g, "/");
    const files = await existing("[a](<out/한 글.html>) `" + join(ws, "out", "한 글.html") + "` ../b.png gone.png folder.png", ws, ws);
    assert.deepEqual(files, [
      { path: "out/한 글.html", full: join(ws, "out", "한 글.html").replace(/\\/g, "/"), name: "한 글.html", folder: "out", page: true },
      { path: outside, full: outside, name: "b.png", folder: root.replace(/\\/g, "/"), page: false },
    ]);
    assert.equal(tabPath(join(root, "ws2", "a.png"), ws), join(root, "ws2", "a.png").replace(/\\/g, "/"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
