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

export type CleanerItem = {
	id:string; workspaceId:string; title:string; path:string; pinned?:boolean; stamp:string;
	child:boolean; manual?:boolean; members:string[];
};
export const choiceKey = (row:Pick<CleanerItem,"child"|"id">) => (row.child ? "a:" : "w:")+row.id;

export function isKept(row:CleanerItem, excluded:ReadonlySet<string>) {
	return excluded.has(choiceKey(row)) || (row.child
		? excluded.has("w:"+row.workspaceId)
		: row.members.some(id => excluded.has("a:"+id)));
}

// A parent archive cascades to children, including those in other workspaces.
// Only archive a childless agent, or a space without children outside its scope.
export function externalChild(members:ReadonlySet<string>, agents:readonly {
	id:string; archivedAt?:string|null; labels?:Readonly<Record<string,string>>; parentAgentId?:string|null
}[]) {
	return agents.some(a => !a.archivedAt && !members.has(a.id) &&
		members.has(a.labels?.["paseo.parent-agent-id"] || a.parentAgentId || ""));
}

// Revalidate immediately before dispatch. Cancellation never starts another
// wave, even if the current read or an archive is still pending.
export async function archiveBatches(
	rows: CleanerItem[], refresh: () => Promise<CleanerItem[]>,
	archive: (item: CleanerItem) => Promise<boolean>, current: () => boolean,
	progress: (processed: number, done: number) => void,
) {
	const width = 4;
	let done = 0, processed = 0;
	for (let i = 0; i < rows.length && current(); i += width) {
		const stamps = new Map((await refresh()).map(row => [choiceKey(row), row.stamp]));
		if (!current()) break;
		await Promise.all(rows.slice(i, i + width).map(async row => {
			try {
				if (current() && stamps.get(choiceKey(row)) === row.stamp && await archive(row)) done++;
			} catch { /* Unconfirmed results do not count as archived. */ }
			finally { progress(++processed,done); }
		}));
	}
	return done;
}

export function childStamp(a:{updatedAt:string; title:string|null; status:string; workspaceId?:string;lastUserMessageAt?:string|null}) {
	return JSON.stringify([a.updatedAt,a.title,a.status,a.workspaceId,a.lastUserMessageAt]);
}

// Keep the native 15-item window. Request the three slices together and
// report each actual reply, including partial success and out-of-order replies.
export const archiveSlices = [3, 5, 7] as const;
export const archiveChunkSize = archiveSlices.reduce((sum,size)=>sum+size,0);

export async function archiveChildrenInWaves<T>(
	rows: T[], send:(items:T[])=>Promise<number>, current:()=>boolean,
	progress:(done:number)=>void,
) {
	let done = 0;
	for (let start=0; start<rows.length && current(); start+=archiveChunkSize) {
		let offset=start;
		const results=await Promise.allSettled(archiveSlices.map(async size=>{
			const slice=rows.slice(offset,offset+size);
			offset+=size;
			if (!slice.length || !current()) return;
			const archived=await send(slice);
			if (archived<0 || !Number.isInteger(archived) || archived>slice.length) throw Error("Invalid archive count");
			done+=archived;
			if (current()) progress(done);
		}));
		const failure=results.find(r=>r.status==="rejected");
		if (failure) throw failure.reason;
		if (start+archiveChunkSize<rows.length && current()) await new Promise<void>(resolve=>setTimeout(resolve,0));
	}
	return done;
}

// One count at a time. New replies extend the target without restarting the ramp.
export function archiveStepMs(shown:number) {
	return Math.max(16,Math.round(75*Math.pow(0.87,shown)));
}

export function initialUnchecked(items: CleanerItem[]) {
	return new Set(items.filter(i=>i.manual).map(choiceKey));
}

export function bulkSelection(eligible: CleanerItem[], unchecked: ReadonlySet<string>, clear: boolean) {
	const next = new Set(unchecked);
	for (const item of eligible) {
		if (clear) next.add(choiceKey(item));
		else if (!item.manual) next.delete(choiceKey(item));
	}
	return next;
}
