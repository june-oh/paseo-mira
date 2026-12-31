import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

// provider·model이 비어 있으면 '자동': 쓸 수 있는 모델 중 가장 가벼운 것을 고른다.
export const classifySettings = defineSettings({
	id: "classify",
	scope: "host",
	version: 1,
	schema: z.object({
		aiTitle: z.boolean().default(false),
		autoTitle: z.boolean().default(true),
		auto: z.boolean().default(false),
		answerButtons: z.boolean().default(true),
		provider: z.string().trim().max(100).default(""),
		model: z.string().trim().max(200).default(""),
		// "provider/model" for side questions. Empty picks the lightest model.
		btwModel: z.string().trim().max(300).default(""),
		// Side questions run without asking for approval, in the mode of the provider that never asks.
		btwFree: z.boolean().default(false),
		// The "faster" switch in the side question box, and the model and thinking level to go back to.
		btwFast: z.boolean().default(false),
		btwBack: z.object({ model: z.string().max(300), thinking: z.string().max(60).nullable() }).nullable().default(null),
	}),
});

/** The pinned workspaces, first one first. */
export const previousChatSettings = defineSettings({
	id: "previous-chat",
	scope: "host",
	version: 1,
	schema: z.object({
		from: z.string().max(160).default(""),
		to: z.string().max(160).default(""),
	}),
});

export const pinSettings = defineSettings({
	id: "pins",
	scope: "host",
	version: 1,
	schema: z.object({ order: z.array(z.string().max(100)).max(500).default([]) }),
});

const choice = z.object({ id: z.string(), label: z.string() });
export const listChatModels = defineRpc({
	name: "chat.models",
	input: z.object({}),
	output: z.array(z.object({ provider: z.string(), model: z.string(), label: z.string() })),
});

export const listModels = defineRpc({
	name: "classify.models",
	input: z.object({}),
	output: z.object({
		providers: z.array(choice.extend({ models: z.array(choice) })),
		ranked: z.array(z.object({ provider: z.string(), model: z.string(), label: z.string() })),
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

export const routeChat = defineRpc({
	name: "route.chat",
	input: z.object({
		workspaceId: z.string(), provider: z.string(), model: z.string(),
		text: z.string().min(1).max(2000), current: z.string().max(140),
		titles: z.array(z.string().max(140)).min(1).max(5),
	}),
	output: z.number().int().min(0).max(5),
});

export const retitleChat = defineRpc({
	name: "title.retitle",
	input: z.object({ agentId: z.string() }),
	output: z.object({ title: z.string() }),
});

export const retitleWorkspace = defineRpc({
	name: "title.workspace",
	input: z.object({ workspaceId: z.string() }),
	output: z.object({ title: z.string() }),
});

export const retitleRaw = defineRpc({
	name: "title.fill",
	input: z.object({}),
	output: z.object({ done: z.number(), failed: z.number(), skipped: z.number() }),
});

export const btwNewSpace = defineRpc({
	name: "btw.newspace",
	input: z.object({ agentId:z.string().min(1), title:z.string().trim().min(1).max(120) }),
	output: z.object({ id:z.string(), title:z.string(), path:z.string() }),
});

export const btwContext = defineRpc({
	name: "btw.context",
	input: z.object({ agentId: z.string().min(1) }),
	output: z.object({ text: z.string() }),
});

export const btwRename = defineRpc({
	name: "btw.rename",
	input: z.object({ agentId: z.string().min(1), title: z.string().trim().min(1).max(120).regex(/^[^\r\n\0]+$/) }),
	output: z.object({ title: z.string() }),
});

export const btwOpen = defineRpc({
	name: "btw.open",
	// Each question gets a chat of its own. `follow` names the chat of an answer that the question goes on from.
	input: z.object({ title: z.string().trim().min(1).max(60), question: z.string().max(2000).default(""), fast: z.boolean().default(false), follow: z.string().max(100).nullable().default(null) }),
	output: z.object({ agentId: z.string(), provider: z.string(), cold: z.boolean(), fresh: z.boolean(), label: z.string() }),
});
