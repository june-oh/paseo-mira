// Splits a message into parts you can answer one at a time: a paragraph, a list item, a table row or a code block.
// The agent already has the message, so the quote only has to point at it. A short one adds little to the context.
const LONGEST = 80;
const clip = (text: string) => Array.from(text).length > LONGEST ? Array.from(text).slice(0, LONGEST - 1).join("") + "…" : text;

export function parts(text: string): string[] {
	const out: string[] = [];
	let lines: string[] = [];
	const flush = () => {
		const joined = lines.join(" ").trim();
		lines = [];
		if (joined) out.push(joined);
	};
	const source = text.replace(/\r\n?/g, "\n").split("\n");
	for (let i = 0; i < source.length; i++) {
		const line = source[i].trim();
		const fence = /^(`{3,}|~{3,})\s*([\w-]*)/.exec(line);
		if (fence) {
			flush();
			const body: string[] = [];
			while (++i < source.length && !source[i].trim().startsWith(fence[1])) body.push(source[i]);
			const code = body.join("\n");
			// A drawn card has no text of its own, so its title stands for it.
			if (fence[2] === "ui") out.push(...[...code.matchAll(/\bCard\(\s*"((?:[^"\\]|\\.)+)"/g)].map(match => match[1].replace(/\\(.)/g, "$1")));
			else if (fence[2] !== "app" && code.trim()) out.push(code.trim().split("\n")[0].trim() + (body.filter(item => item.trim()).length > 1 ? " …" : ""));
			continue;
		}
		// Pictures and rules hold nothing to quote. The host also adds a title line around some pictures.
		const plain = line.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim();
		if (!plain || /^([-*_]\s*){3,}$/.test(plain) || /^\|?[\s:|-]+\|[\s:|-]*$/.test(plain)) { flush(); continue; }
		if (plain.startsWith("|")) { flush(); out.push(plain.replace(/^\||\|$/g, "").split("|").map(cell => cell.trim()).filter(Boolean).join(" · ")); continue; }
		const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(plain) ?? /^#{1,6}\s+(.*)$/.exec(plain);
		if (item) { flush(); lines.push(item[1]); if (plain.startsWith("#")) flush(); continue; }
		lines.push(plain.replace(/^>\s?/, ""));
	}
	flush();
	return out.filter(part => /[\p{L}\p{N}]/u.test(part));
}

/** What the list and the quote show: no Markdown marks and no link addresses. */
export const plain = (part: string) => part.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|`)/g, "");

/** The start of the newest answer in a page of the chat, or null. Notes before a tool call come earlier, so they lose. */
export function answerStart(entries: readonly { item: { type: string } }[]): string | null {
	for (const { item } of [...entries].reverse()) {
		if (item.type !== "assistant_message") continue;
		const found = parts((item as { text?: string }).text ?? "");
		if (found.length) return found.slice(0, 3).join(" ");
	}
	return null;
}

/** Puts the quote after what is already typed, with an empty line to write on. */
export function withQuote(prompt: string, part: string) {
	const before = prompt.trimEnd();
	return (before ? before + "\n\n" : "") + "> " + clip(plain(part).replace(/\s+/g, " ").trim()) + "\n\n";
}
