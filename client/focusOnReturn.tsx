import { useEffect, useRef } from "react";
import { AppState, View } from "react-native";
import { type PluginChatFooterItemProps, useAgents, useComposers, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useFocusOnReturn } from "./appearance";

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
		let away = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		// focus() opens a chat that is not on screen, so only the chat in view may call it.
		const focusIfInView = () => marker.current?.measureInWindow((_x, _y, width) => {
			if (!(width > 0)) return;
			const { tabs, focusedTabId } = layout.get();
			const tab = tabs.find((item) => item.id === focusedTabId);
			if (tab?.panelId !== "paseo/agent" || tab.params.agentId !== agentId) return;
			void latest.current?.focus().catch(() => {});
		});
		const subscription = AppState.addEventListener("change", (next) => {
			clearTimeout(timer);
			// iOS also reports "inactive" for Control Center and banners. Those do not leave the app.
			if (next === "background") away = true;
			if (next !== "active" || !away) return;
			away = false;
			timer = setTimeout(focusIfInView, 300);
		});
		return () => {
			clearTimeout(timer);
			subscription.remove();
		};
	}, [agentId, layout]);
	return <View ref={marker} collapsable={false} style={{ width: "100%", height: 0 }} />;
}
