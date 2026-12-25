import { open, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const MINUTE = 60_000;
// A model keeps what it read of a chat for a while. After that the whole chat is read again at full price, so another
// model costs nothing extra. Claude Code writes the real time into its log, so that wins over this list.
const KEPT: Record<string, number> = { claude: 60 * MINUTE, codex: 30 * MINUTE };
const UNKNOWN = 60 * MINUTE;
// A question needs a moment to reach the model, so a cache about to end counts as gone.
const MARGIN = 30_000;
const TAIL = 512 * 1024;

type Entry = {
	type?: string; isSidechain?: boolean; timestamp?: string;
	message?: { model?: string; usage?: { cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number } } };
};

/** The last request in a Claude Code log and how long its cache lives. Claude Code uses 5 minutes or 1 hour, by plan. */
export function lastCache(lines: readonly string[]): { at: number; kept: number | null } | null {
	let at: number | null = null;
	for (let i = lines.length - 1; i >= 0; i--) {
		if (!lines[i].includes('"usage"')) continue;
		let entry: Entry;
		try { entry = JSON.parse(lines[i]) as Entry; } catch { continue; }
		if (entry.type !== "assistant" || entry.isSidechain || !entry.message?.usage || entry.message.model === "<synthetic>") continue;
		const time = Date.parse(entry.timestamp ?? "");
		if (at === null && Number.isFinite(time)) at = time;
		const wrote = entry.message.usage.cache_creation;
		// The end of the chat expires first, so the shorter time counts.
		const kept = wrote?.ephemeral_5m_input_tokens ? 5 * MINUTE : wrote?.ephemeral_1h_input_tokens ? 60 * MINUTE : null;
		if (at !== null && kept) return { at, kept };
	}
	return at === null ? null : { at, kept: null };
}

/** The end of the log of one session. The folder name depends on the path of the chat, so look in each one. */
async function tail(session: string, root = join(process.env.CLAUDE_CONFIG_DIR?.trim() || join(homedir(), ".claude"), "projects")) {
	for (const folder of await readdir(root)) {
		const file = await open(join(root, folder, session + ".jsonl"), "r").catch(() => null);
		if (!file) continue;
		try {
			const { size } = await file.stat();
			const start = Math.max(0, size - TAIL), buffer = Buffer.alloc(size - start);
			await file.read(buffer, 0, buffer.length, start);
			const lines = buffer.toString("utf8").split("\n");
			return start ? lines.slice(1) : lines;
		} finally { await file.close(); }
	}
	return null;
}

type Chat = { provider: string; status: string; lastUserMessageAt?: string | null; persistence?: { provider: string; sessionId: string } | null };

/** True when the model has forgotten the chat, so a lighter model can take over at no extra cost. */
export async function isCold(chat: Chat, now = Date.now(), read: (session: string) => Promise<string[] | null> = tail) {
	if (chat.status === "running" || chat.status === "initializing") return false;
	const session = chat.persistence;
	const log = session?.provider === "claude" && /^[0-9a-f-]{36}$/i.test(session.sessionId)
		? lastCache(await read(session.sessionId).catch(() => null) ?? []) : null;
	const at = log?.at ?? Date.parse(chat.lastUserMessageAt ?? "");
	if (!Number.isFinite(at)) return false;
	return now - at > (log?.kept ?? KEPT[session?.provider ?? chat.provider] ?? UNKNOWN) - MARGIN;
}
