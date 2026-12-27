import { matchesCursor } from "../shared/answerRow";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useComposers, usePaseo } from "@getpaseo/plugin/client";
import { parts, plain } from "../shared/reply";
import { REPLY_SOURCE, replyItem } from "../shared/replySource";
import { useLabels } from "./i18n";
import type { SheetProps } from "./underAnswer";

const PAGE = 120;
const ENOUGH = 8;

type Message = { key: string; mine: boolean; parts: string[] };
type Page = Awaited<ReturnType<ReturnType<ReturnType<typeof usePaseo>["agents"]["ref"]>["timeline"]["refetch"]>>;

/** Answer one message, or one part of it. The answer above the button comes first and starts open, then older messages. */
export function ReplySheet({ agentId, host, theme, layout, row, close }: SheetProps) {
	const { t } = useLabels();
	const paseo = usePaseo();
	const [composer] = useComposers({ agentId });
	const [list, setList] = useState<Message[]>([]);
	const [older, setOlder] = useState<Page["startCursor"] | null>(null);
	const [state, setState] = useState<"busy" | "ready" | "failed">("busy");
	const [open, setOpen] = useState<string | null>(null);
	const live = useRef(true);
	const c = theme.colors;

	const load = async (from: Page["startCursor"] | null) => {
		setState("busy");
		try {
			const found: Message[] = [];
			let cursor = from;
			// Tool calls fill most pages, so read on until there is something to show.
			for (let page = 0; page < 4 && found.length < ENOUGH; page++) {
				const result: Page = await paseo.agents.ref(agentId).timeline.refetch({
					...(cursor ? { direction: "before" as const, cursor } : { direction: "tail" as const }), limit: PAGE, projection: "projected",
				});
				if (cursor && !matchesCursor(cursor, result)) throw new Error("Expired answer");
				for (const entry of [...result.entries].reverse()) {
					const item = entry.item;
					if (item.type !== "user_message" && item.type !== "assistant_message") continue;
					const split = parts(item.text);
					if (split.length) found.push({ key: result.epoch + ":" + entry.seqStart, mine: item.type === "user_message", parts: split });
				}
				cursor = result.hasOlder ? result.startCursor : null;
				if (!cursor) break;
			}
			if (!live.current) return;
			setList(before => [...(from ? before : []), ...found.filter(item => !from || !before.some(old => old.key === item.key))]);
			if (!list.length && found[0] && !found[0].mine && found[0].parts.length > 1) setOpen(found[0].key);
			setOlder(cursor);
			setState("ready");
		} catch { if (live.current) setState("failed"); }
	};
	useEffect(() => {
		live.current = true;
		void load(row ? { epoch: row.epoch, seq: row.end + 1 } : null);
		return () => { live.current = false; };
	}, [agentId, row?.epoch, row?.end]);

	const quote = (part: string, mine: boolean) => {
		if (!composer) return;
		composer.addAttachment({ sourceId: REPLY_SOURCE, item: replyItem(part, mine, host.id, agentId) });
		close();
		// The sheet holds the focus until it is gone.
		setTimeout(() => { void Promise.resolve(composer.focus()).catch(() => {}); }, layout.compact ? 350 : 0);
	};

	return <ScrollView style={{ maxHeight: layout.compact ? 520 : 420 }} keyboardShouldPersistTaps="handled">
		<View style={{ paddingBottom: 12 }}>
			{list.map((message, index) => {
				const many = message.parts.length > 1;
				const shown = open === message.key;
				return <View key={message.key} style={{ borderTopWidth: index ? 1 : 0, borderTopColor: c.border }}>
					<Pressable accessibilityRole="button" accessibilityState={many ? { expanded: shown } : undefined}
						onPress={() => many ? setOpen(shown ? null : message.key) : quote(message.parts[0], message.mine)}
						style={({ pressed }) => ({ minHeight: 56, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: pressed ? c.surface2 : undefined })}>
						<View style={{ flex: 1, minWidth: 0, gap: 2 }}>
							<Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>{t(message.mine ? "replyMine" : "replyAnswer")}</Text>
							<Text numberOfLines={shown ? 1 : 2} style={{ color: shown ? c.foregroundMuted : c.foreground, fontSize: 15, lineHeight: 21 }}>{plain(message.parts.slice(0, 3).join(" "))}</Text>
						</View>
						<Icon name={many ? shown ? "ChevronUp" : "ChevronDown" : "CornerDownRight"} size={18} color={c.foregroundMuted} />
					</Pressable>
					{shown && <View style={{ paddingBottom: 8 }}>
						{message.parts.map((part, at) => <Pressable key={at} accessibilityRole="button" onPress={() => quote(part, message.mine)}
							style={({ pressed }) => ({ minHeight: 44, marginLeft: 12, paddingLeft: 12, paddingRight: 12, paddingVertical: 10, justifyContent: "center", borderLeftWidth: 2, borderLeftColor: c.border, backgroundColor: pressed ? c.surface2 : undefined })}>
							<Text numberOfLines={4} style={{ color: c.foreground, fontSize: 15, lineHeight: 21 }}>{plain(part)}</Text>
						</Pressable>)}
					</View>}
				</View>;
			})}
			{state === "busy" && <View style={{ minHeight: 56, justifyContent: "center" }}><ActivityIndicator color={c.foregroundMuted} /></View>}
			{state === "ready" && !list.length && !older && <Text style={{ color: c.foregroundMuted, padding: 12 }}>{t("replyNone")}</Text>}
			{(state === "failed" || (state === "ready" && older)) && <Pressable accessibilityRole="button" onPress={() => void load(older ?? (row ? { epoch: row.epoch, seq: row.end + 1 } : null))}
				style={({ pressed }) => ({ minHeight: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.55 : 1 })}>
				<Text style={{ color: c.foregroundMuted, fontSize: 14 }}>{t(state === "failed" ? "replyRetry" : "replyOlder")}</Text>
			</Pressable>}
		</View>
	</ScrollView>;
}
