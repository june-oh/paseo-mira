import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

// Never send the question, tool input, or answer to the sidebar.
export const questions = defineSubscription({
	name: "activity.pending",
	input: z.object({}),
	event: z.object({
		pending: z.array(z.object({ id: z.string(), kind: z.enum(["question", "permission"]) })),
		helping: z.array(z.string()),
		waiting: z.array(z.string()).optional(),
		seen: z.array(z.string()),
		notices: z.array(z.object({ id: z.string(), at: z.string() })),
		requested: z.array(z.string()).optional(),
		sent: z.array(z.object({ id: z.string(), at: z.string() })),
	}),
});
