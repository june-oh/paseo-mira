import { titleLabel } from "../shared/tasks.ts";

// A leading category is an explicit title choice, even if Paseo used the same first line.
function tagged(text: string) {
	return /^(?:\[[^\]\r\n]+\]|【[^】\r\n]+】|［[^］\r\n]+］)/u.test(text.trimStart());
}

// Generate a short title from the first request on the host, without a model call.
export function initialTitle(prompt: string) {
	const first = prompt.split(/\r?\n/).find(line => line.trim())?.trim().replace(/\s+/g, " ");
	if (!first || tagged(first) || /^(?:<|\x60{3}|https?:|\/|\{|\[\[)|(?:password|secret|api[_ -]?key|token|비밀번호)\s*[:=]|\S+@\S+|https?:\/\//i.test(first)) return null;
	const text = first
		.replace(/^(?:#{1,6}\s+|(?:야|저기|혹시|제발|음|좀|please|can you|could you)[,，! ]+)+/i, "")
		.replace(/[.!?。！？]+$/u, "")
		.replace(/\s*(?:해\s*주(?:세요|실래요)|해\s*줘|해봐|부탁해요|お願いします|してください)$/u, "")
		.replace(/만들어\s*줘$/, "제작")
		.replace(/고쳐\s*줘$/, "수정")
		.replace(/(?:을|를)\s+(제작|수정|추가|정리|분석|구현|개발|검토)$/, " $1")
		.replace(/[^\p{L}\p{M}\p{N} .,+#()_·-]/gu, " ").replace(/\s+/g, " ").trim();
	if (text.length < 3 || /^(?:okay|thanks|continue|안녕하세요|고마워|알겠어|계속해)$/i.test(text)) return null;
	const chars = Array.from(text);
	const part = chars.slice(0, 32).join("");
	const split = part.lastIndexOf(" ");
	const title = chars.length > 32 && split >= 18 && chars[32] !== " " ? part.slice(0, split) : part.trim();
	return { title, provisional: first.slice(0, 60).trim() };
}

export function canName(current: string | null | undefined, provisional: string) {
	return !tagged(provisional) && (!current?.trim() || (!tagged(current) && current === provisional));
}

export function hasTitleOwner(plugins: unknown) {
	return !Array.isArray(plugins) || plugins.some(p => p?.id === "paseo-context-titles" && p.enabled !== false);
}

export function categoryTitle(title: string, category: unknown, prompt = title) {
	if (tagged(title)) return title;
	return "[" + titleLabel(title, category, prompt) + "] " + title;
}
