import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const id = z.string().min(8).max(80);
/** Speech from this device, as 16 kHz mono PCM in base64. `seq` starts at 0. */
export const dictatePush = defineRpc({
	name: "dictate.push",
	input: z.object({ id, seq: z.number().int().min(0).max(100_000), audio: z.string().max(1_500_000) }),
	output: z.object({ ok: z.boolean() }),
});
export const dictateEnd = defineRpc({
	name: "dictate.end",
	input: z.object({ id, last: z.number().int().min(-1), keep: z.boolean() }),
	output: z.object({ text: z.string() }),
});
