import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const file = z.object({ path: z.string(), name: z.string(), folder: z.string(), page: z.boolean() });
export type AnswerFile = z.infer<typeof file>;

/** The files that one answer names, or the last answer. Only files that exist. */
export const answerFiles = defineRpc({
	name: "answer.files",
	input: z.object({ agentId: z.string().min(1).max(200), at: z.object({ epoch: z.string(), end: z.number().int() }).optional() }),
	output: z.array(file),
});
