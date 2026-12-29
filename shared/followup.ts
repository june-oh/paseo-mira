// Only inspect the final answer. Never evaluate UI source or send text to a model.
export function replyPrompt(answer: string): string | null {
	// Empty string means a form without a title. Null means there is no request.
	let choice: string | null = null;
	const prose = answer.replace(/^[ \t]*```([^\n]*)\n([\s\S]*?)^[ \t]*```[ \t]*$/gm, (_, language: string, source: string) => {
		if (language.trim() === "ui") {
			const code = source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
			if (/\b(?:Form|Decision|Plan|Questions)\s*\(|\bButton\s*\([^)]*\b(?:Send|Queue)\s*\(/.test(code)) {
				choice = source.match(/\bCard\(\s*"([^"\n]{1,120})"/)?.[1] ?? "";
			}
		}
		return "\n";
	}).replace(/^[ \t]*(?:>|#).*$/gm, "").replace(/`[^`\n]*`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\*\*|__/g, "").trim();
	const lines = prose.split(/\n+/).map(s => s.trim()).filter(Boolean);
	// A question can precede a short list of options.
	let i = lines.length - 1;
	while (i > 0 && i >= lines.length - 6 && /^(?:[-*•]|[A-Da-d1-9][.)])\s/.test(lines[i])) i--;
	const last = lines[i]?.split(/(?<=[.!。！？])\s+/).at(-1) ?? "";
	if (/^(?:FAQ|Q\s*[:.]|예시|Example:|例如|例：)/i.test(last)) return choice;
	if (/[?？]$/.test(last)) return last;
	const request = [
		/(?:골라|선택해|정해|답해|답변해|알려|말씀해|보내|입력해|회신해|결정해)\s*(?:주세요|주실래요|주시겠어요|줘)/,
		/(?:선택|답변|회신|결정|의견|승인)(?:이|을|이 더|가)?\s*(?:필요합니다|부탁드립니다|기다리겠습니다|주세요)/,
		/^(?:please |could you |can you )?(?:choose|pick|reply with|tell me|confirm whether|select one|let me know (?:which|whether))\b/i,
		/(?:選んで|教えて|回答して|選択して)ください|请(?:选择|告诉我|回复|决定)/,
	];
	return request.some(pattern => pattern.test(last)) ? last : choice;
}
