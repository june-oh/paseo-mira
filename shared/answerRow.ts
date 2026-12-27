import { z } from "zod";

/** The row that Mira adds under a finished answer. It holds only where the answer is, not its text. */
export const ANSWER_ROW = "answer-actions";
export const answerRow = z.object({
	epoch: z.string(),
	/** The last item of the answer. */
	end: z.number().int(),
	/** The message that started it. An answer that a background task started has none. */
	prompt: z.number().int().nullable(),
});
export type AnswerRow = z.infer<typeof answerRow>;

type Entry = { turnId?: string | null; seqStart: number; seqEnd: number; item: { type: string } };

/** Null when the turn has no answer, or when a newer turn started before the read. */
export function rowFor(turnId: string | null, page: { epoch: string; entries: readonly Entry[] }): AnswerRow | null {
	const turn = turnId ? page.entries.filter(entry => entry.turnId === turnId) : [];
	if (!turn.some(entry => entry.item.type === "assistant_message") || turn.some(entry => entry.item.type === "plugin" && (entry.item as { kind?: string }).kind === ANSWER_ROW)) return null;
	return { epoch: page.epoch, end: Math.max(...turn.map(entry => entry.seqEnd)), prompt: turn.findLast(entry => entry.item.type === "user_message")?.seqStart ?? null };
}

/** A stale cursor can return the current tail after a rewind. */
export function matchesCursor(cursor: { epoch: string; seq: number }, page: { epoch: string; entries: readonly { seqEnd: number }[] }) {
	return page.epoch === cursor.epoch && page.entries.every(entry => entry.seqEnd < cursor.seq);
}
