import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

// Never send the question, tool input, or answer to the sidebar.
export const questions = defineSubscription({
	name: "activity.pending",
	input: z.object({}),
	event: z.object({
		pending: z.array(z.object({ id: z.string(), kind: z.enum(["question", "permission"]) })),
		// Completed chats that the user marked as seen in the list.
		seen: z.array(z.string()).default([]),
		sent: z.array(z.object({ id: z.string(), at: z.string() })),
	}),
});
