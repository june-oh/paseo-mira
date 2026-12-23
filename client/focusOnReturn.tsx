import { useEffect, useRef } from "react";
import { AppState, TextInput, View } from "react-native";
import { type PluginChatFooterItemProps, useAgents, useComposers, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useFocusOnReturn } from "./appearance";

// A phone that was away for long reconnects and can mount the chat again, so this outlives the component.
const REMOUNT_WINDOW = 20_000;
const mounted = new Map<object, string>();
let leaving: Set<string> | null = null;
let returned: { chats: Set<string>; at: number } | null = null;

function typing() {
	const element = globalThis.document?.activeElement;
	if (element) return element.matches("input, textarea, [contenteditable]");
	return !!TextInput.State?.currentlyFocusedInput?.();
}

// Puts the cursor back in the chat input after the user switches to another app and returns.
export function FocusOnReturn({ agentId }: PluginChatFooterItemProps) {
	const enabled = useFocusOnReturn();
	const workspaceId = useAgents({ groupBy: (agent) => agent.workspace.id, where: (agent) => agent.id === agentId })[0]?.key;
	return enabled && workspaceId ? <Refocus agentId={agentId} workspaceId={workspaceId} /> : null;
}

function Refocus({ agentId, workspaceId }: { agentId: string; workspaceId: string }) {
	const [composer] = useComposers({ agentId });
	const layout = useWorkspaceLayout(workspaceId);
	const marker = useRef<View>(null);
	const latest = useRef(composer);
	latest.current = composer;
	useEffect(() => {
		const self = {};
		mounted.set(self, agentId);
		let timer: ReturnType<typeof setTimeout> | undefined;
		// focus() opens a chat that is not on screen, so only the chat in view may call it.
		const focusIfInView = () => marker.current?.measureInWindow((_x, _y, width) => {
			if (!(width > 0) || !returned?.chats.has(agentId)) return;
			const { tabs, focusedTabId } = layout.get();
			const tab = tabs.find((item) => item.id === focusedTabId);
			if (tab?.panelId !== "paseo/agent" || tab.params.agentId !== agentId) return;
			returned = null;
			// The user is already typing somewhere else, such as the side question box.
			if (typing()) return;
			void latest.current?.focus().catch(() => {});
		});
		const schedule = () => {
			clearTimeout(timer);
			if (returned?.chats.has(agentId) && Date.now() - returned.at < REMOUNT_WINDOW) timer = setTimeout(focusIfInView, 300);
		};
		const subscription = AppState.addEventListener("change", (next) => {
			clearTimeout(timer);
			// iOS also reports "inactive" for Control Center and banners. Those do not leave the app.
			if (next === "background") { returned = null; leaving = new Set(mounted.values()); }
			if (next !== "active") return;
			if (leaving) { returned = { chats: leaving, at: Date.now() }; leaving = null; }
			schedule();
		});
		// The chat mounted again after a return.
		if (AppState.currentState === "active") {
			if (leaving?.has(agentId)) { returned = { chats: leaving, at: Date.now() }; leaving = null; }
			schedule();
		}
		return () => {
			clearTimeout(timer);
			mounted.delete(self);
			subscription.remove();
		};
	}, [agentId, layout]);
	return <View ref={marker} collapsable={false} style={{ width: "100%", height: 0 }} />;
}
