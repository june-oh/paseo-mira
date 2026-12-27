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

/**
 * Tells Lobi that Mira opens the HTML files and pictures of an answer, so Lobi does not list them again.
 * It is a count: each host runs its own copy of Mira, and on a reload the new copy can start before the old one stops.
 */
const OPENS_FILES = Symbol.for("june-oh.mira.opens-files");
function tellLobi() {
	const shared = globalThis as { [OPENS_FILES]?: number };
	shared[OPENS_FILES] = (shared[OPENS_FILES] ?? 0) + 1;
	let told = true;
	return () => {
		if (told) shared[OPENS_FILES] = Math.max(0, (shared[OPENS_FILES] ?? 0) - 1);
		told = false;
	};
}

export default function contribute(client: PluginClientContext) {
	const phone = phoneScroll(client.sidebarView);
	const removers: Array<() => void> = [phone.dispose];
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
		removers.push(client.addChatFooterItem({ id: "under-answer", Component: UnderAnswer }), client.addChatFooterItem({ id: "focus-on-return", Component: FocusOnReturn }), tellLobi());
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
				if (!compact) return sidebar;
				return <View style={{ flex: 1, minHeight: 0 }} onLayout={({ nativeEvent: { layout } }) =>
					phone.measure(layout.width, layout.height)}>{sidebar}</View>;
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
