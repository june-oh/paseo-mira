import { useEffect, useRef } from "react";
import { type PluginComposerPillItemProps, useAgent, useWorkspace, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useToast } from "@getpaseo/plugin/client/ui";
import { sidebarTitle } from "../shared/tasks";
import { useLabels } from "./i18n";

const SHOWN_FOR = 5000;

// The phone header shows only the workspace title. Opening a chat briefly names it under that header.
// This draws no pill. A pill item is the only slot that mounts with each chat on screen.
export function ChatName({ agentId, workspaceId, layout }: PluginComposerPillItemProps) {
	const { locale } = useLabels();
	const toast = useToast();
	const title = useAgent(agentId, (agent) => agent.title)?.trim();
	const workspace = useWorkspace(workspaceId, (item) => item.title)?.trim();
	const names = useWorkspace(workspaceId, (item) => JSON.stringify(item.metadata?.miraTitles ?? null));
	const open = useWorkspaceLayout(workspaceId, ({ tabs, focusedTabId }) => {
		const tab = tabs.find((item) => item.id === focusedTabId);
		return tab?.panelId === "paseo/agent" && tab.params.agentId === agentId;
	});
	const name = layout.compact && title && title !== workspace
		? sidebarTitle(title, locale, JSON.parse(names ?? "null"), agentId) : null;
	const latest = useRef({ name, toast });
	latest.current = { name, toast };
	const ready = open && name !== null;
	// A later rename does not show the name again.
	useEffect(() => {
		const { name, toast } = latest.current;
		if (ready && name) toast.show(name, { durationMs: SHOWN_FOR });
	}, [ready]);
	return null;
}
