// What a chat is waiting for, in the shape the sidebar draws. Answers match what Paseo's own cards send.
type Detail = { type: string } & Record<string, unknown>;
export interface Action { id: string; label: string | null; behavior: "allow" | "deny"; primary: boolean }
export interface Pending {
	id: string; kind: string; name: string; title?: string; description?: string;
	input?: Record<string, unknown>; metadata?: Record<string, unknown>; detail?: unknown;
	actions?: { id: string; label: string; behavior: "allow" | "deny"; variant?: string }[];
}
export interface Question { question: string; header: string; options: { label: string; description?: string }[]; multi: boolean; other: boolean; empty: boolean; placeholder?: string }
export type Picks = Record<number, number[]>;
export type Texts = Record<number, string>;

const text = (value: unknown) => typeof value === "string" && value.trim() ? value : undefined;

// The full request. Nothing is cut here, because the user approves what this shows.
export function describe(request: Pending): { title: string; note?: string; body: string; markdown: boolean } {
	const title = text(request.title) ?? request.name;
	const note = text(request.description);
	const plan = text(request.metadata?.planText) ?? text(request.input?.plan);
	if (request.kind === "plan" && plan) return { title, note, body: plan, markdown: true };
	const d = (request.detail ?? {}) as Detail;
	const lines = (...parts: unknown[]) => parts.map(text).filter(Boolean).join("\n");
	let body = "";
	if (d.type === "shell") body = lines(d.command, d.cwd);
	else if (d.type === "edit") body = lines(d.filePath, text(d.unifiedDiff) ?? lines(
		text(d.oldString)?.replace(/^/gm, "- "), text(d.newString)?.replace(/^/gm, "+ ")));
	else if (d.type === "write") body = lines(d.filePath, d.content);
	else if (d.type === "read") body = lines(d.filePath);
	else if (d.type === "search") body = lines(d.query);
	else if (d.type === "fetch") body = lines(d.url, d.prompt);
	if (!body && request.input && Object.keys(request.input).length) body = JSON.stringify(request.input, null, 2);
	return { title, note, body, markdown: false };
}

// One line for a closed row.
export function headline(request: Pending) {
	if (request.kind === "question") return questionsOf(request)?.[0].question ?? request.title ?? request.name;
	const { title, body, markdown } = describe(request);
	const first = markdown || body.startsWith("{") ? "" : body.split("\n")[0].trim();
	return first || title;
}

export function plainLine(markdown: string) {
	const line = markdown.replace(/```[\s\S]*?(?:```|$)/g, " ").split("\n").map(part => part.trim())
		.find(part => part && !/^(?:[-*_]{3,}|\|.*)$/.test(part)) ?? "";
	return line.replace(/^(?:#{1,6}|>|[-*+]|\d+[.)])\s+/, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|`)/g, "").trim();
}

export type Span = { text: string; bold?: boolean; code?: boolean; url?: string };
export type Block = { mark: string; bold: boolean; spans: Span[] };
/** Short Markdown as lines the sidebar can set in its own font size. Null for code blocks and tables, which need Paseo's. */
export function plainBlocks(markdown: string): Block[] | null {
	if (/^\s*(?:```|~~~|\|)/m.test(markdown)) return null;
	const blocks: Block[] = [];
	let open = false;
	for (const raw of markdown.split("\n")) {
		const line = raw.trim();
		if (!line || /^(?:[-*_]\s*){3,}$/.test(line)) { open = false; continue; }
		const [, bullet, number, head, body] = /^(?:([-*+])\s+|(\d+[.)])\s+|(#{1,6})\s+|>\s+)?(.*)$/.exec(line)!;
		const last = blocks.at(-1);
		// A line break inside a paragraph is a space, as in Markdown.
		if (open && last && body === line) { last.spans.push({ text: " " }, ...spansOf(body)); continue; }
		blocks.push({ mark: bullet ? "•" : number ?? "", bold: !!head, spans: spansOf(body) });
		open = !head;
	}
	return blocks;
}
function spansOf(text: string): Span[] {
	const spans: Span[] = [];
	let at = 0;
	for (const m of text.matchAll(/`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
		if (m.index > at) spans.push({ text: text.slice(at, m.index) });
		if (m[1]) spans.push({ text: m[1], code: true });
		else if (m[2]) spans.push({ text: m[2].replace(/`/g, ""), bold: true });
		else spans.push({ text: m[3], ...(/^https?:/.test(m[4]) ? { url: m[4] } : {}) });
		at = m.index + m[0].length;
	}
	if (at < text.length) spans.push({ text: text.slice(at) });
	return spans;
}

/** An answer for the sidebar. Blocks that only the chat can draw go out, because here they would show as code. */
export function sideAnswer(markdown: string) {
	const text = markdown.replace(/^[ \t]*```(?:ui|app)\b[\s\S]*?(?:^[ \t]*```[ \t]*$|(?![\s\S]))/gm, "").replace(/\n{3,}/g, "\n\n").trim();
	const lines = text.split("\n").filter(line => line.trim());
	const short = text.length <= 200 && lines.length <= 4 && !/```|^\s*\|/m.test(text);
	let lead = plainLine(text);
	// "Here is what I found:" says nothing alone, so the next line comes along.
	if (!short && /[:：]$/.test(lead)) {
		const at = lines.findIndex(line => plainLine(line) === lead);
		lead = [lead, plainLine(lines.slice(at + 1).join("\n"))].filter(Boolean).join(" ");
	}
	return { text, lead: lead || text, short, drawn: text !== markdown.trim() };
}

export function actionsOf(request: Pending): Action[] {
	if (request.actions?.length) return request.actions.map(a => ({ id: a.id, label: a.label, behavior: a.behavior, primary: a.variant === "primary" }));
	return [{ id: "reject", label: null, behavior: "deny", primary: false }, { id: "accept", label: null, behavior: "allow", primary: true }];
}

export function decision(action: Action) {
	return action.behavior === "allow" ? { behavior: "allow" as const, selectedActionId: action.id }
		: { behavior: "deny" as const, selectedActionId: action.id, message: "Denied by user" };
}

export function questionsOf(request: Pending): Question[] | null {
	const raw = request.input?.questions;
	if (!Array.isArray(raw) || !raw.length) return null;
	const out: Question[] = [];
	for (const q of raw as Record<string, unknown>[]) {
		if (!q || typeof q.question !== "string" || typeof q.header !== "string" || !Array.isArray(q.options)) return null;
		const options: Question["options"] = [];
		for (const o of q.options as Record<string, unknown>[]) {
			if (typeof o?.label !== "string") return null;
			options.push({ label: o.label, description: text(o.description) });
		}
		out.push({ question: q.question, header: q.header, options, multi: q.multiSelect === true,
			other: !options.length || q.allowOther === true || q.isOther === true, empty: q.allowEmpty === true, placeholder: text(q.placeholder) });
	}
	return out;
}

export function answered(questions: Question[], picks: Picks, texts: Texts) {
	return questions.every((q, i) => Boolean(picks[i]?.length) || q.other && (Boolean(texts[i]?.trim()) || q.empty));
}

export function answerOf(request: Pending, questions: Question[], picks: Picks, texts: Texts) {
	const answers: Record<string, string> = {};
	questions.forEach((q, i) => {
		const labels = (picks[i] ?? []).map(n => q.options[n].label);
		const typed = q.other ? texts[i]?.trim() : "";
		const value = typed ? (q.multi ? [...labels, typed].join(", ") : typed) : labels.join(", ");
		if (value || q.empty && !q.options.length) answers[q.header] = answers[q.question] = value;
	});
	return { behavior: "allow" as const, updatedInput: { ...request.input, answers } };
}
