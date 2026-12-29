type Tagged = { labels?: Readonly<Record<string, string>>; background?: boolean };

export function delegated(tab: Tagged) {
	return !tab.background && !!tab.labels?.["paseo.parent-agent-id"]?.trim() && tab.labels?.mira !== "btw";
}

type Tab = Tagged & {
	id: string; workspaceId?: string; updatedAt: string; title: string | null;
	status: string; archivedAt?: string | null; lastUserMessageAt: string | null;
	activeTurn?: unknown; nextTurnPending?: boolean; waitingOn?: number | null;
	backgroundWork?: { count: number }; pendingPermissions: readonly unknown[];
	attentionReason?: string | null; metadata?: Readonly<Record<string, unknown>> | null;
};

export function canArchiveTab(tab: Tab, workspaceId: string) {
	return delegated(tab) && tab.workspaceId === workspaceId && !tab.archivedAt && tab.lastUserMessageAt === null
		&& (tab.status === "closed" || tab.status === "idle") && !tab.activeTurn && !tab.nextTurnPending
		&& !tab.waitingOn && !tab.backgroundWork?.count && !tab.pendingPermissions.length
		&& (!tab.attentionReason || tab.attentionReason === "finished") && !tab.metadata?.miraWork;
}

export type Candidate = Pick<Tab, "id" | "title" | "updatedAt">;

export async function archiveTabs(
	workspaceId: string, approved: readonly Candidate[], protectedNow: (id: string) => boolean,
	handle: (id: string) => { refresh(): Promise<{ agent: Tab } | null>; archive(): Promise<{ archivedAt: string }> },
	progress?: (processed: number) => void,
) {
	let processed = 0;
	let archived = 0;
	for (const item of approved) {
		try {
			const ref = handle(item.id);
			const fresh = (await ref.refresh())?.agent;
			if (!fresh || fresh.id !== item.id || fresh.updatedAt !== item.updatedAt || fresh.title !== item.title
				|| !canArchiveTab(fresh, workspaceId) || protectedNow(item.id)) continue;
			if ((await ref.archive()).archivedAt) archived++;
		} catch { /* Report any unconfirmed tabs as skipped. */ }
		finally { progress?.(++processed); }
	}
	return archived;
}
