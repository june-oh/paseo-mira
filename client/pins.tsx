import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { type AgentRef, type PluginSidebarViewProps, type WorkspaceRef, useAgent, useSettings, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, useToast } from "@getpaseo/plugin/client/ui";
import { sidebarTitle } from "../shared/tasks";
import { pinSettings } from "../shared/classify";
import { useLocalOrder } from "./order";
import { inOrder, move } from "../shared/pins";
import { useLabels } from "./i18n";

type Theme = PluginSidebarViewProps["theme"];

/** The order of the pinned workspaces. The host keeps it, so the phone and the computer show the same. */
export function usePinOrder(pinned: readonly WorkspaceRef[]) {
	const { t } = useLabels();
	const toast = useToast();
	const settings = useSettings(pinSettings);
	const saved = settings.status === "ready" ? settings.values.order : null;
	// What the user just did, ahead of the saved order.
	const [mine, setMine] = useState<string[] | null>(null);
	const latest = useRef(settings);
	latest.current = settings;
	const line = useRef<Promise<unknown>>(Promise.resolve());
	const wanted = useRef<string[] | null>(null);
	useEffect(() => { if (mine && JSON.stringify(mine) === JSON.stringify(saved)) setMine(null); }, [mine, saved]);
	const order = mine ?? saved ?? [];
	const save = (refs: readonly WorkspaceRef[]) => {
		const next = refs.map(ref => ref.id);
		setMine(next);
		wanted.current = next;
		// Quick taps save one after another. Only the newest order goes out.
		line.current = line.current.then(async () => {
			const now = latest.current;
			if (wanted.current !== next || now.status !== "ready") return;
			await now.save({ order: next }, now.revision);
		}).catch(() => { if (wanted.current === next) { setMine(null); toast.error(t("actionFailed")); } });
	};
	const { ids } = useLocalOrder("pinned", inOrder(pinned, order), order.length > 0);
	const byKey = new Map(pinned.map(ref => [ref.key, ref]));
	const refs = ids.map(key => byKey.get(key)!);
	return { refs, ready: settings.status === "ready", save };
}

type RowProps = { reference: WorkspaceRef; index: number; last: boolean; theme: Theme; shift(to: number): void };

/** A workspace with one chat goes by the name of that chat, as in the sidebar. */
function SingleRow({ single, ...props }: RowProps & { single: AgentRef }) {
	const { t } = useLabels();
	const chat = useAgent(single, item => item.title?.trim());
	return <Row {...props} chat={{ id: single.id, title: chat || t("newChat") }} />;
}

function Row({ reference, index, last, theme, shift, chat }: RowProps & { chat?: { id: string; title: string } }) {
	const { t, locale } = useLabels();
	const c = theme.colors;
	const found = useWorkspace(reference, item => JSON.stringify([item.title?.trim() || item.name, item.metadata?.miraTitles ?? null]));
	const [name, names] = found ? JSON.parse(found) as [string, unknown] : ["…", null];
	const title = chat ? sidebarTitle(chat.title, locale, names, chat.id) : sidebarTitle(name, locale, names);
	const arrow = (icon: string, label: string, to: number, off: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={label + " · " + title} accessibilityState={{ disabled: off }} disabled={off} onPress={() => shift(to)}
		style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", opacity: off ? 0.25 : 1, backgroundColor: pressed ? c.surface2 : undefined })}>
		<Icon name={icon} size={19} color={c.foreground} />
	</Pressable>;
	return <View style={{ minHeight: 54, flexDirection: "row", alignItems: "center", paddingLeft: 12, borderTopWidth: index ? 1 : 0, borderTopColor: c.border }}>
		<Text numberOfLines={2} style={{ flex: 1, minWidth: 0, color: c.foreground, fontSize: 15, lineHeight: 20 }}>{title}</Text>
		{arrow("ArrowUpToLine", t("moveTop"), 0, index === 0)}
		{arrow("ArrowUp", t("moveUp"), index - 1, index === 0)}
		{arrow("ArrowDown", t("moveDown"), index + 1, last)}
	</View>;
}

/** Arrows instead of dragging: on a phone, a drag here would also move the sheet or the list. */
export function PinOrderButton({ refs, singles, save, theme, phone }: { refs: readonly WorkspaceRef[]; singles: ReadonlyMap<string, AgentRef>; save(refs: readonly WorkspaceRef[]): void; theme: Theme; phone: boolean }) {
	const { t } = useLabels();
	const [open, setOpen] = useState(false);
	return <>
		<Pressable testID="mira-pin-order" accessibilityRole="button" accessibilityLabel={t("pinOrder")} hitSlop={phone ? 6 : 2} onPress={() => setOpen(true)}
			style={({ pressed }) => ({ width: phone ? 36 : 28, height: phone ? 36 : 28, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? theme.colors.surface2 : undefined })}>
			<Icon name="ArrowUpDown" size={phone ? 17 : 14} color={theme.colors.foregroundMuted} />
		</Pressable>
		{open && <Modal title={t("pinOrder")} open onOpenChange={next => { if (!next) setOpen(false); }}>
			<Modal.Content scrollable contentContainerStyle={{ paddingHorizontal: phone ? 4 : 12, paddingVertical: 8, gap: 0 }}>
				{refs.map((ref, index) => {
					const single = singles.get(ref.key);
					const props = { reference: ref, index, last: index === refs.length - 1, theme, shift: (to: number) => save(move(refs, index, to)) };
					return single ? <SingleRow key={ref.key} single={single} {...props} /> : <Row key={ref.key} {...props} />;
				})}
			</Modal.Content>
		</Modal>}
	</>;
}
