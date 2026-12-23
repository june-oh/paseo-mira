import { Text, View } from "react-native";
import { type PluginComposerPillItemProps, useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { sidebarTitle } from "../shared/tasks";
import { useLabels } from "./i18n";

// The phone header shows only the workspace title, so this names the chat on screen.
export function ChatName({ agentId, workspaceId, layout, theme }: PluginComposerPillItemProps) {
	const { locale } = useLabels();
	const title = useAgent(agentId, (agent) => agent.title)?.trim();
	const workspace = useWorkspace(workspaceId, (item) => item.title)?.trim();
	const names = useWorkspace(workspaceId, (item) => JSON.stringify(item.metadata?.miraTitles ?? null));
	if (!layout.compact || !title || title === workspace) return null;
	const color = theme.colors.foregroundMuted;
	return <View accessible accessibilityRole="text" accessibilityLabel={title} testID="mira-chat-name"
		style={{ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 6, paddingHorizontal: 4 }}>
		<Icon name="MessageSquare" size={14} color={color} />
		<Text numberOfLines={1} style={{ maxWidth: 140, color, fontSize: 13 }}>{sidebarTitle(title, locale, JSON.parse(names ?? "null"), agentId)}</Text>
	</View>;
}
