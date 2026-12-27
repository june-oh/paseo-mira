import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

/** Chat id to the time of the completion notice that the user checked off. A new completion has a new time, so it shows again. */
export const seenSettings = defineSettings({
	id: "seen",
	scope: "host",
	version: 1,
	schema: z.object({ chats: z.record(z.string(), z.string()).default({}) }),
});

/** Works out the marks to save. Only a client can save settings. */
export const seenMarks = defineRpc({
	name: "activity.seen",
	input: z.object({ checks: z.array(z.object({ id: z.string().max(100), at: z.string().min(1).max(100) })).min(1).max(500) }),
	output: z.object({ chats: z.record(z.string(), z.string()) }),
});
