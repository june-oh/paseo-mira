import test from "node:test";
import assert from "node:assert/strict";
import { sideAnswer } from "../shared/respond.ts";

test("a short answer shows whole", () => {
  assert.deepEqual(sideAnswer("**Lima.**"), { text: "**Lima.**", lead: "Lima.", short: true, drawn: false });
});
test("a drawn card leaves, the text around it stays", () => {
  const got = sideAnswer("Nothing started.\n\n```ui\nCard(\"A\", [\n  Code(\"x\", \"js\")\n])\n```\n\nAsk again later.");
  assert.equal(got.text, "Nothing started.\n\nAsk again later.");
  assert.equal(got.drawn, true);
});
test("an answer that is only a card, also when it is cut off", () => {
  for (const text of ["```ui\nCard(1)\n```", "```app\n<p>"]) assert.deepEqual([sideAnswer(text).text, sideAnswer(text).drawn], ["", true]);
});
test("a normal code block stays, and the answer opens on tap", () => {
  const got = sideAnswer("Run this:\n\n```sh\nnpm test\n```\nThen commit.");
  assert.equal(got.short, false);
  assert.equal(got.lead, "Run this: Then commit.");
  assert.match(got.text, /npm test/);
});
test("a long answer leads with its first line", () => {
  const got = sideAnswer("**Codex** used it.\n\n" + "- a point about the work\n".repeat(12));
  assert.deepEqual([got.short, got.lead], [false, "Codex used it."]);
});

test("short Markdown becomes lines, code and tables go to Paseo", async () => {
  const { plainBlocks } = await import("../shared/respond.ts");
  assert.deepEqual(plainBlocks("**Yes.** Use `npm`\nnow.\n\n- [docs](https://a.b)\n2. [file](C:/x)\n## End"), [
    { mark: "", bold: false, spans: [{ text: "Yes.", bold: true }, { text: " Use " }, { text: "npm", code: true }, { text: " " }, { text: "now." }] },
    { mark: "•", bold: false, spans: [{ text: "docs", url: "https://a.b" }] },
    { mark: "2.", bold: false, spans: [{ text: "file" }] },
    { mark: "", bold: true, spans: [{ text: "End" }] },
  ]);
  assert.equal(plainBlocks("a\n```\nx\n```"), null);
  assert.equal(plainBlocks("| a |\n|--|"), null);
});
