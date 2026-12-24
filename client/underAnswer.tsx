import { useState, type ComponentType } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { useAgent, useComposers, type PluginChatFooterItemProps } from "@getpaseo/plugin/client";
import { ReplySheet } from "./reply";
import { UndoSheet } from "./undo";
import { useLabels } from "./i18n";

export type SheetProps = Pick<PluginChatFooterItemProps, "agentId" | "host" | "theme" | "layout"> & { close(): void };

const BUTTONS: { key: "reply" | "undo"; icon: string; Sheet: ComponentType<SheetProps> }[] = [
	{ key: "reply", icon: "Reply", Sheet: ReplySheet },
	{ key: "undo", icon: "Undo2", Sheet: UndoSheet },
];

/**
 * Reply and undo under the last answer. Paseo has no slot under each message. A plugin can only redraw whole
 * answers, and that would take them away from plugins that draw cards in them.
 */
export function UnderAnswer({ agentId, host, theme, layout }: PluginChatFooterItemProps) {
	const { t } = useLabels();
	const [composer] = useComposers({ agentId });
	const starting = useAgent(agentId, agent => agent.status === "initializing");
	const [open, setOpen] = useState<"reply" | "undo" | null>(null);
	if (!composer || starting) return null;
	const c = theme.colors;
	const shown = BUTTONS.find(button => button.key === open);
	return <View style={{ flexDirection: "row", gap: layout.compact ? 4 : 0 }}>
		{BUTTONS.map(({ key, icon }) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={t(key)} onPress={() => setOpen(key)}
			style={({ pressed }) => ({ minHeight: layout.compact ? 44 : 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: pressed ? c.surface2 : undefined })}>
			<Icon name={icon} size={layout.compact ? 18 : 15} color={c.foregroundMuted} />
			<Text style={{ color: c.foregroundMuted, fontSize: layout.compact ? 14 : 13 }}>{t(key)}</Text>
		</Pressable>)}
		{shown && <Modal title={t(shown.key)} open onOpenChange={next => { if (!next) setOpen(null); }}>
			{/* The list scrolls itself. The question is short, so the window fits it. */}
			<Modal.Content scrollable={shown.key === "undo"} contentContainerStyle={{ paddingHorizontal: layout.compact ? 4 : 12, paddingVertical: 8, gap: 0 }}>
				<shown.Sheet agentId={agentId} host={host} theme={theme} layout={layout} close={() => setOpen(null)} />
			</Modal.Content>
		</Modal>}
	</View>;
}
