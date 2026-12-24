import { defineRpc, PluginAttachmentSearchPayloadSchema, type PluginAttachmentItem } from "@getpaseo/plugin";
import { z } from "zod";
import { clip, plain, start } from "./reply";

export const REPLY_SOURCE = "reply";

/** The picker behind the + menu: the last answer of each recent chat. */
export const replySearch = defineRpc({
	name: "reply.search",
	input: z.object({ query: z.string().max(300) }),
	output: PluginAttachmentSearchPayloadSchema,
});

const oneLine = (text: string) => clip(plain(text).replace(/\s+/g, " ").trim());

/** A reply sits in the message box as an attachment. The agent has the message already, so it gets only the start. */
export function replyItem(part: string, mine: boolean, hostId: string, agentId: string): PluginAttachmentItem {
	const quote = oneLine(part);
	return {
		id: agentId + ":" + (mine ? "user:" : "answer:") + quote, identifier: "", title: quote, resourceType: "reply",
		url: `paseo://h/${encodeURIComponent(hostId)}/agent/${encodeURIComponent(agentId)}`,
		text: `The user replies to this part of ${mine ? "their own earlier message" : "your earlier answer"} in this chat:\n> ${quote}`,
	};
}

const MOST = 4000;
/** An answer from another chat. The agent does not know it, so it gets the text. */
export function answerItem(text: string, chat: string, agentId: string): PluginAttachmentItem {
	return {
		id: agentId + ":last", identifier: "", title: chat, subtitle: oneLine(start(text)), resourceType: "answer",
		url: "paseo://",
		text: `The last answer in the chat "${chat}":\n\n${text.length > MOST ? text.slice(0, MOST) + "…" : text}`,
	};
}
