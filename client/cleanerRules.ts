type Space = { id: string; workspaceKind: string; status: string; pinnedAt?: string | null; background?: boolean;
	archivingAt?: string | null; waitingOn?: number | null; updatedAt?: string | null; lastUserMessageAt?: string | null;
	activityAt?: string | null; workspaceDirectory: string; name: string; title?: string | null; metadata?: Record<string,unknown> | null };

// Managed worktrees can be removed by workspace archive. Keep them out of bulk cleanup.
export function safeSpace(space: Space) {
	return (space.workspaceKind === "directory" || space.workspaceKind === "local_checkout")
		&& space.status === "done" && !space.archivingAt && !space.background && !space.waitingOn && space.metadata?.mira !== "btw";
}
export function spaceStamp(s: Space) {
	return JSON.stringify([s.id,s.title,s.name,s.workspaceDirectory,s.updatedAt,s.lastUserMessageAt,s.activityAt,s.pinnedAt]);
}
export function safeMember(a: {status:string;activeTurn?:unknown;nextTurnPending?:boolean;waitingOn?:number|null;
	backgroundWork?:{count:number};pendingPermissions:readonly unknown[];requiresAttention?:boolean;metadata?:Record<string,unknown>|null}) {
	return (a.status==="closed" || a.status==="idle") && !a.activeTurn && !a.nextTurnPending && !a.waitingOn &&
		!a.backgroundWork?.count && !a.pendingPermissions.length && !a.requiresAttention && !a.metadata?.miraFollowUp;
}
