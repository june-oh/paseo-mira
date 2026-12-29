/** Only visible chat text, never tool calls, reasoning or plugin events. */
export function sideDraft(items: readonly { type: string; text?: unknown }[]) {
	const lines: string[] = [];
	for (const item of items.slice().reverse()) {
		if (item.type !== "user_message" && item.type !== "assistant_message") continue;
		if (typeof item.text !== "string" || !item.text.trim()) continue;
		const text = item.text.trim();
		lines.unshift((item.type === "user_message" ? "Q: " : "A: ") + (text.length > 1800 ? text.slice(0, 1799) + "…" : text));
		if (lines.length === 8) break;
	}
	return lines.join("\n\n");
}
