import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const agentId = z.string().min(1).max(200);
const mode = z.enum(["conversation", "both"]);
export type UndoMode = z.infer<typeof mode>;

/** The last message the user sent, and what the host can undo for it. */
export const undoPeek = defineRpc({
	name: "undo.peek",
	input: z.object({ agentId }),
	output: z.object({ messageId: z.string(), text: z.string(), images: z.number(), running: z.boolean(), modes: z.array(mode) }).nullable(),
});
export const undoRun = defineRpc({
	name: "undo.run",
	input: z.object({ agentId, messageId: z.string().min(1).max(400), mode }),
	output: z.object({ result: z.enum(["done", "changed", "failed"]), error: z.string().nullable() }),
});
