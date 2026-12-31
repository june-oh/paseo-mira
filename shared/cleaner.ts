import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { archiveChunkSize } from "./cleanerRules";
import { z } from "zod";

export const cleanerSettings = defineSettings({
	id: "cleaner", scope: "host", version: 1,
	schema: z.object({ excluded: z.array(z.string().min(1).max(200)).default([]) }),
});

export const archiveChildren = defineRpc({
	name: "cleaner.archive-children",
	input: z.object({rows:z.array(z.object({
		id:z.string().min(1), workspaceId:z.string().min(1), stamp:z.string(), manual:z.boolean().optional(),
	})).min(1).max(archiveChunkSize)}),
	output: z.object({done:z.number().int().nonnegative()}),
});

export const cleanerOrigins = defineRpc({
	name: "cleaner.origins",
	input: z.object({}),
	output: z.array(z.object({id:z.string(), sender:z.string()})),
});
