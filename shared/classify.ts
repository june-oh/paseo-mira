import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

// provider·model이 비어 있으면 '자동': 쓸 수 있는 모델 중 가장 가벼운 것을 고른다.
export const classifySettings = defineSettings({
	id: "classify",
	scope: "host",
	version: 1,
	schema: z.object({
		auto: z.boolean().default(false),
		provider: z.string().trim().max(100).default(""),
		model: z.string().trim().max(200).default(""),
	}),
});

const choice = z.object({ id: z.string(), label: z.string() });
export const listModels = defineRpc({
	name: "classify.models",
	input: z.object({}),
	output: z.object({
		providers: z.array(choice.extend({ models: z.array(choice) })),
		lightest: z.object({ provider: z.string(), model: z.string(), label: z.string() }).nullable(),
	}),
});

export const classifyOne = defineRpc({
	name: "classify.one",
	input: z.object({ workspaceId: z.string(), apply: z.boolean().default(false) }),
	output: z.object({ category: z.array(z.string()), brand: z.array(z.string()), model: z.string() }),
});

export const classifyMissing = defineRpc({
	name: "classify.missing",
	input: z.object({}),
	output: z.object({ done: z.number(), failed: z.number(), skipped: z.number() }),
});
