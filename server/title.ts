import { titleLabel } from "../shared/tasks.ts";

// A leading category is an explicit title choice, even if Paseo used the same first line.
export function isTagged(text: string) {
	return tagged(text);
}

function tagged(text: string) {
	return /^(?:\[[^\]\r\n]+\]|【[^】\r\n]+】|［[^］\r\n]+］)/u.test(text.trimStart());
}

const SECRET = /(?:password|secret|api[_ -]?key|token|비밀번호)\s*[:=]|\S+@\S+/i;
const LINK = /https?:\/\/\S+/gi;
const SKIP = /^(?:<|\x60{3}|\/|\{|\[\[)/;

// Read the first request on the host. A link line falls through to the next line or to the model.
export function initialTitle(prompt: string) {
	const lines = prompt.split(/\r?\n/).map(line => line.trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 12);
	const first = lines[0];
	if (!first || tagged(first)) return null;
	const request = lines.join("\n").slice(0, 800);
	if (SECRET.test(request.replace(LINK, " "))) return null;
	const linked = /https?:\/\//i.test(request);
	const source = lines.map(line => line.replace(LINK, " ").trim()).find(line => line && !SKIP.test(line)) ?? "";
	const title = shortTitle(source);
	if (!title && !linked) return null;
	return { title, provisional: first.slice(0, 60).trim(), request };
}

function shortTitle(line: string) {
	const text = line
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
	return chars.length > 32 && split >= 18 && chars[32] !== " " ? part.slice(0, split) : part.trim();
}

// Paseo may shorten the first line, so a title that is a long enough prefix of it still counts.
export function canName(current: string | null | undefined, provisional: string) {
	if (tagged(provisional)) return false;
	const title = current?.trim().replace(/(?:…|\.\.\.)$/u, "").trim();
	if (!title) return true;
	return !tagged(title) && (title === provisional || (Array.from(title).length >= 20 && provisional.startsWith(title)));
}

export function hasTitleOwner(plugins: unknown) {
	return !Array.isArray(plugins) || plugins.some(p => p?.id === "paseo-context-titles" && p.enabled !== false);
}

// Context Titles keeps a title it finds on a new tab unless it may replace existing titles.
export function contextTitlesRenames(preferences: unknown) {
	const values = (preferences as {values?: {replaceExisting?: unknown; tab?: {enabled?: unknown}}} | null)?.values;
	return values?.replaceExisting === true && values.tab?.enabled !== false;
}

const TAG = /^\s*(?:\[([^\]\r\n]+)\]|【([^】\r\n]+)】|［([^］\r\n]+)］)\s*/u;

// Chat titles that may go to the model, and the category they all share, if there is one.
export function chatTopics(titles: (string | null | undefined)[]) {
	const tags = new Set<string>(), topics = new Set<string>();
	for (const title of titles) {
		const text = title?.replace(/\s+/g, " ").trim();
		if (!text || SECRET.test(text.replace(LINK, " "))) continue;
		const match = TAG.exec(text);
		const body = text.slice(match?.[0].length ?? 0).trim();
		if (!body) continue;
		tags.add(match ? match[1] ?? match[2] ?? match[3] : "");
		topics.add(Array.from(body).slice(0, 80).join(""));
	}
	const [tag] = tags;
	return { topics: [...topics].slice(0, 20), tag: tags.size === 1 && tag ? tag : null };
}

export interface GivenTitle { title: string; chats: string[] }
export function givenTitle(value: unknown): GivenTitle | null {
	const given = value as Partial<GivenTitle> | null | undefined;
	return typeof given?.title === "string" && Array.isArray(given.chats) ? { title: given.title, chats: given.chats } : null;
}

// Widen a workspace title only while it is still the one Mira gave, and a chat has joined since.
export function needsWiderTitle(current: string | null | undefined, given: GivenTitle | null, chats: string[]) {
	return Boolean(given && current === given.title && chats.length > 1 && chats.some(id => !given.chats.includes(id)));
}

export function categoryTitle(title: string, category: unknown, prompt = title) {
	if (tagged(title)) return title;
	return "[" + titleLabel(title, category, prompt) + "] " + title;
}
