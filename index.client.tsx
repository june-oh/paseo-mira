import { touchLayout } from "./client/touchLayout";
import { enableMobilePins, MobilePins } from "./client/mobilePins";
import { DraftToolbar } from "./client/clearDraft";
import { ChatName } from "./client/chatName";
import { ChatFinder } from "./client/chatFinder";
import { REPLY_SOURCE, replySearch } from "./shared/replySource";
import { ANSWER_ROW, answerRow } from "./shared/answerRow";
import { AnswerButtons, UnderAnswer } from "./client/underAnswer";
import { ContextPill } from "./client/context";
import { FocusOnReturn } from "./client/focusOnReturn";
import { useLayoutEffect } from "react";
import { View } from "react-native";
import { phoneScroll } from "./client/phoneScroll";
import { messages } from "./client/i18n";
import { PhoneViewToggle, SidebarSettings } from "./client/appearance";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { BrandBadges } from "./client/badge";
import { ClassifySettingsScreen } from "./client/settings";
import { BrandSidebar } from "./client/sidebar";

export default function contribute(client: PluginClientContext) {
	const phone = phoneScroll(client.sidebarView);
	const removers: Array<() => void> = [phone.dispose, enableMobilePins()];
	if (client.addAction && client.addKeybinding) {
		for (const [action, key, combo, scope] of [
			["swap-chat", "previousChat", "Mod+Shift+Y", "swap-chat"],
			["quick-enter", "btwAsk", "Enter", "quick-submit"],
			["return-chat", "returnChat", "Escape", "quick-input"],
			["quick", "btwPlaceholder", "Mod+Shift+M", "pad"],
			["next", "quickNext", "ArrowDown", "hits"],
			["previous", "quickPrev", "ArrowUp", "hits"],
		] as const) {
			removers.push(client.addAction({ id: action, title: messages.message(key), context: "global" }),
				client.addKeybinding({ action, combo, when: { scope } }));
		}
		// iOS can keep bare arrows for caret movement in a focused text field.
		for (const [action, combo] of [["next", "Mod+ArrowDown"], ["previous", "Mod+ArrowUp"]] as const) {
			removers.push(client.addKeybinding({ id: action + ".modified", action, combo, when: {scope:"hits"} }));
		}
	}
	if (client.addComposerItem) {
		removers.push(client.addComposerItem({ id: "clear-draft", Component: DraftToolbar }));
	}
	if (client.addComposerPillItem) {
		removers.push(client.addComposerPillItem({
			id: "chat-name", title: messages.message("chatName"), Component: ChatName,
		}), client.addComposerPillItem({
			id: "context", title: messages.message("context"), Component: ContextPill,
		}), client.addComposerPillItem({
			id: "chat-finder", title: messages.message("findChat"), Component: ChatFinder,
		}));
	}
	if (client.addChatFooterItem) {
		removers.push(client.addChatFooterItem({ id: "under-answer", Component: UnderAnswer }), client.addChatFooterItem({ id: "focus-on-return", Component: FocusOnReturn }));
	}
	if (client.addAttachmentSource) removers.push(client.addAttachmentSource({
		id: REPLY_SOURCE, title: messages.message("reply"), icon: "CornerDownRight", pickerTitle: messages.message("replyPick"), searchPlaceholder: messages.message("findChat"), search: replySearch,
	}));
	if (client.addTimelineRenderer) removers.push(client.addTimelineRenderer({ kind: ANSWER_ROW, version: 1, schema: answerRow, Component: AnswerButtons }));
	if (client.addSidebarHeaderItem) {
		removers.push(client.addSidebarHeaderItem({
			id: "mobile-scroll",
			title: messages.message("mobileScroll"),
			Component: ({ layout }) => {
				useLayoutEffect(() => layout.compact ? phone.mountHeader() : undefined, [layout.compact]);
				return null;
			},
		}));
	}
	if (client.addWorkspaceRowBadgeItem) {
		removers.push(
			client.addWorkspaceRowBadgeItem({ id: "brand", title: messages.message("badges"), icon: "Tag", Component: BrandBadges }),
		);
	}
	if (client.addSidebarFooterItem) {
		removers.push(client.addSidebarFooterItem({
			id: "mobile-view",
			title: messages.message("switchView"),
			Component: (props) => <PhoneViewToggle {...props} controller={phone.preference} />,
		}));
	}
	removers.push(
		client.addSidebarView({
			id: "brand-sidebar",
			title: messages.message("sidebar"),
			description: messages.message("description"),
			Component: (props) => {
				const compact = props.layout.compact;
				useLayoutEffect(() => {
					if (compact) return () => phone.measure(0, 0);
				}, [compact]);
				const sidebar = <BrandSidebar {...props} controller={client.sidebarView} />;
				if (!touchLayout(props.layout)) return sidebar;
				return <View style={{ flex: 1, minHeight: 0 }} onLayout={({ nativeEvent: { layout } }) =>
					compact && phone.measure(layout.width, layout.height)}><MobilePins {...props}/>{sidebar}</View>;
			},
		}),
	);
	removers.push(
		client.addSettingsScreen({ id: "appearance", title: messages.message("appearance"), icon: "Palette", Component: (props) => <SidebarSettings {...props} controller={phone.preference} /> }),
		client.addSettingsScreen({ id: "classify", title: messages.message("classification"), icon: "Sparkles", Component: ClassifySettingsScreen }),
	);
	return () => {
		for (const remove of removers) remove();
	};
}
