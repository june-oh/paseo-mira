import { connectHost, type HostClient } from "./host";
import type { UndoMode } from "../shared/undo";

type Last = { messageId: string; text: string; images: number; later: number; running: boolean; modes: UndoMode[] };

async function find(client: HostClient, id: string, wanted?: number, load = true): Promise<Last | null> {
	const { prompts, epoch } = await client.listAgentTimelinePrompts(id);
	const seq = wanted ?? prompts.reduce((top, prompt) => Math.max(top, prompt.seq), -1);
	if (!prompts.some(prompt => prompt.seq === seq)) return null;
	const page = await client.fetchAgentTimeline(id, { direction: "before", cursor: { epoch, seq: seq + 1 }, limit: 1, projection: "canonical" });
	const item = page.entries.at(-1)?.item;
	if (item?.type !== "user_message" || !item.messageId) return null;
	// A message from before a change of provider cannot be undone.
	if (page.activeSegmentStartSeq && seq <= page.activeSegmentStartSeq) return null;
	const flags = page.agent?.capabilities;
	// A chat not used since the host started is not loaded, and then the host says it can undo nothing.
	if (load && page.agent?.status === "closed") { await client.refreshAgent(id); return find(client, id, wanted, false); }
	const modes: UndoMode[] = [];
	if (flags?.supportsRewindConversation) modes.push("conversation");
	if (flags?.supportsRewindBoth) modes.push("both");
	return modes.length ? { messageId: item.messageId, text: item.text, images: item.images?.length ?? 0, later: prompts.filter(prompt => prompt.seq > seq).length, running: page.agent?.status === "running", modes } : null;
}

/** Undoes a message and all that came after it, with the host's own rewind. */
export function undoer(connect: () => HostClient = () => connectHost("undo")) {
	const busy = new Set<string>();
	async function open<T>(work: (client: HostClient) => Promise<T>) {
		const client = connect();
		try { await client.connect(); return await work(client); }
		finally { void Promise.resolve(client.close()).catch(() => {}); }
	}
	return {
		peek: (id: string, seq?: number) => open(client => find(client, id, seq)),
		async run(id: string, messageId: string, mode: UndoMode, later = 0, seq?: number) {
			if (busy.has(id)) return { result: "failed" as const, error: null };
			busy.add(id);
			try {
				return await open(async client => {
					// Never remove more than the messages the user was told about.
					const now = await find(client, id, seq);
					if (now?.messageId !== messageId || now.later !== later || !now.modes.includes(mode)) return { result: "changed" as const, error: null };
					try {
						const reply = await client.rewindAgent(id, messageId, mode);
						return reply.ok === false ? { result: "failed" as const, error: reply.error ?? null } : { result: "done" as const, error: null };
					} catch (error) { return { result: "failed" as const, error: error instanceof Error ? error.message : null }; }
				});
			} finally { busy.delete(id); }
		},
	};
}
