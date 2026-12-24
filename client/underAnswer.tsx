import { useEffect, useRef, useState, type ComponentType } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { useAgent, useComposers, usePaseo, type PluginChatFooterItemProps, type PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { ReplySheet } from "./reply";
import { UndoSheet } from "./undo";
import { ANSWER_ROW, type AnswerRow } from "../shared/answerRow";
import { lastAnswer, start } from "../shared/reply";
import { REPLY_SOURCE, replyItem } from "../shared/replySource";
import { useLabels } from "./i18n";

export type SheetProps = Pick<PluginChatFooterItemProps, "agentId" | "host" | "theme" | "layout"> & { row?: AnswerRow; close(): void };

const BUTTONS: { key: "reply" | "undo"; icon: string; Sheet: ComponentType<SheetProps> }[] = [
	{ key: "reply", icon: "CornerDownRight", Sheet: ReplySheet },
	{ key: "undo", icon: "Undo2", Sheet: UndoSheet },
];

/** A right-click on a computer does what press and hold does on a phone. React Native has no type for it. */
const rightClick = (run: () => void) => ({ onContextMenu: (event: { preventDefault(): void; stopPropagation(): void }) => { event.preventDefault(); event.stopPropagation(); run(); } }) as object;

/** Tells the footer that a chat got a new row, so the buttons do not show twice. */
const added = new Set<() => void>();

/**
 * Reply and undo under one answer. Paseo has no slot under each message, and a plugin that redraws answers takes
 * them away from plugins that draw cards in them. So the server adds a row of its own after each finished answer.
 */
export function AnswerButtons({ agentId, host, theme, layout, item }: PluginTimelineItemProps<AnswerRow>) {
	useEffect(() => { for (const check of added) check(); }, []);
	return <Buttons agentId={agentId} host={host} theme={theme} layout={layout} row={item.data} />;
}

/** The same buttons at the end of the chat, while an answer runs and in chats from before the rows. */
export function UnderAnswer({ agentId, host, theme, layout }: PluginChatFooterItemProps) {
	const paseo = usePaseo();
	const agent = useAgent(agentId, agent => ({ running: agent.status === "running", at: agent.lastActivityAt }));
	const running = agent?.running ?? false;
	// Hidden until the first look, so nothing flashes in a chat that has rows.
	const [covered, setCovered] = useState(true);
	useEffect(() => {
		if (running) { setCovered(false); return; }
		let on = true;
		const check = () => void paseo.agents.ref(agentId).timeline.refetch({ direction: "tail", limit: 1, projection: "projected" }).then(page => {
			const item = page.entries.at(-1)?.item;
			if (on) setCovered(item?.type === "plugin" && item.kind === ANSWER_ROW);
		}, () => { if (on) setCovered(false); });
		// The row comes a moment after the answer ends.
		const wait = setTimeout(check, 600);
		added.add(check);
		return () => { on = false; clearTimeout(wait); added.delete(check); };
	}, [agentId, running, agent?.at]);
	return covered ? null : <Buttons agentId={agentId} host={host} theme={theme} layout={layout} />;
}

function Buttons({ agentId, host, theme, layout, row }: Omit<SheetProps, "close">) {
	const { t } = useLabels();
	const [composer] = useComposers({ agentId });
	const starting = useAgent(agentId, agent => agent.status === "initializing");
	const paseo = usePaseo();
	const [open, setOpen] = useState<"reply" | "undo" | null>(null);
	const busy = useRef(false);
	const latest = useRef(composer);
	latest.current = composer;
	// The button belongs to one answer, so a tap attaches that answer. A long press or a right-click opens the list to pick a part.
	const reply = async () => {
		if (busy.current) return;
		busy.current = true;
		try {
			const page = await paseo.agents.ref(agentId).timeline.refetch({
				...(row ? { direction: "before" as const, cursor: { epoch: row.epoch, seq: row.end + 1 } } : { direction: "tail" as const }), limit: 40, projection: "projected",
			});
			const answer = lastAnswer(page.entries);
			const box = latest.current;
			if (!answer || !box) { setOpen("reply"); return; }
			box.addAttachment({ sourceId: REPLY_SOURCE, item: replyItem(start(answer), false, host.id, agentId) });
			void Promise.resolve(box.focus()).catch(() => {});
		} catch { setOpen("reply"); }
		finally { busy.current = false; }
	};
	if (!composer || starting) return null;
	const c = theme.colors;
	const shown = BUTTONS.find(button => button.key === open);
	return <View style={{ flexDirection: "row", gap: layout.compact ? 4 : 0, ...(row ? { marginTop: -16, marginBottom: -12, marginLeft: -10 } : { marginTop: 8 }) }}>
		{BUTTONS.filter(button => button.key === "reply" || row?.prompt !== null).map(({ key, icon }) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={t(key)} onPress={() => key === "reply" ? void reply() : setOpen(key)} onLongPress={() => setOpen(key)} {...rightClick(() => setOpen(key))}
			style={({ pressed }) => ({ minHeight: layout.compact ? 44 : 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: pressed ? c.surface2 : undefined })}>
			<Icon name={icon} size={layout.compact ? 18 : 15} color={c.foregroundMuted} />
			<Text style={{ color: c.foregroundMuted, fontSize: layout.compact ? 14 : 13 }}>{t(key)}</Text>
		</Pressable>)}
		{shown && <Modal title={t(shown.key)} open onOpenChange={next => { if (!next) setOpen(null); }}>
			{/* The list scrolls itself. The question is short, so the window fits it. */}
			<Modal.Content scrollable={shown.key === "undo"} contentContainerStyle={{ paddingHorizontal: layout.compact ? 4 : 12, paddingVertical: 8, gap: 0 }}>
				<shown.Sheet agentId={agentId} host={host} theme={theme} layout={layout} row={row} close={() => setOpen(null)} />
			</Modal.Content>
		</Modal>}
	</View>;
}
