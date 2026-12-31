import {connectHost} from "./host";
import type {PaseoApi} from "./classify";
import {requestSender} from "./agentRequests.ts";
import {cleanerMode} from "../shared/delegated";
import {childStamp} from "../shared/cleanerRules";

// Reuse the connection across client-controlled batches. Nothing queues for
// archive on the host. Dropping a request or closing the dialog stops dispatch.
export function archiveConnection(connect = () => connectHost("archive")) {
	let active:ReturnType<typeof connect>|undefined;
	let ready:Promise<void>|undefined;
	let timer:ReturnType<typeof setTimeout>|undefined;
	let users=0, failed=false;
	function close() {
		clearTimeout(timer);
		const client=active;
		failed=false;
		active=undefined;
		ready=undefined;
		if (client) void Promise.resolve(client.close()).catch(()=>{});
	}
	async function run<T>(work:(client:ReturnType<typeof connect>)=>Promise<T>) {
		clearTimeout(timer);
		users++;
		try {
			const client=active ??= connect();
			ready ??= client.connect();
			await ready;
			return await work(client);
		} catch (error) {
			// A failed slice must not disconnect siblings already in flight.
			failed=true;
			throw error;
		} finally {
			if (--users===0 && active) {
				if (failed) close();
				else timer=setTimeout(close,10000);
			}
		}
	}
	return {run,close};
}

// Read only the first event. Never send conversation text to the sidebar.
// A normal reply to an existing chat is not evidence that an agent started it.
export function cleanerIndex() {
	const cache = new Map<string,{stamp:string; sender?:string}>();
	return async (paseo:PaseoApi) => {
		const list = await paseo.agents.list({includeBackground:true});
		const agents = list.entries.map(e=>e.agent).filter(a=>!a.archivedAt);
		const live = new Set(agents.map(a=>a.id));
		for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
		const origins = new Map<string,string>();
		const queue = agents.filter(a => {
			const parent = a.labels?.["paseo.parent-agent-id"]?.trim() || (a as {parentAgentId?:string}).parentAgentId;
			if (parent) origins.set(a.id,parent);
			return !parent && a.labels?.mira !== "btw";
		});
		async function worker() {
			for (let agent; (agent=queue.pop());) {
				const {id,updatedAt:stamp}=agent;
				let record=cache.get(id);
				if (!record || record.stamp!==stamp) {
					try {
						const page=await paseo.agents.ref(id).timeline.refetch({direction:"after",limit:1,projection:"canonical"});
						if (page.error || !page.entries.length) continue;
						record={stamp,sender:requestSender(id,page)};
						cache.set(id,record);
					} catch { continue; }
				}
				if (record.sender) origins.set(id,record.sender);
			}
		}
		await Promise.all(Array.from({length:4},worker));
		return origins;
	};
}

// Paseo's closeItems archives agents, coalescing workspace updates for the batch.
// Never pass terminals. Only include previously selected, unchanged leaf agents.
export async function archiveChildBatch(pool:ReturnType<typeof archiveConnection>, paseo:PaseoApi, rows:{id:string; workspaceId:string; stamp:string;manual?:boolean}[], lookup=cleanerIndex()) {
	return pool.run(async client => {
		const origins = await lookup(paseo);
		const list = await paseo.agents.list({includeBackground:true});
		const selected = new Map(rows.map(row=>[row.id,row]));
		const agents = list.entries.map(entry=>entry.agent).filter(a=>!a.archivedAt);
		const parents = new Set(agents.map(a=>a.labels?.["paseo.parent-agent-id"] || (a as {parentAgentId?:string}).parentAgentId));
		for (const sender of origins.values()) parents.add(sender);
		const agentIds = agents.filter(a=>{
			const row = selected.get(a.id);
			if (!row || parents.has(a.id) || row.stamp!==childStamp(a)) return false;
			const mode=cleanerMode(a,row.workspaceId,origins.get(a.id));
			return mode==="manual" ? row.manual===true : mode==="auto" && !row.manual;
		}).map(a=>a.id);
		if (!agentIds.length) return {done:0};
		const result = await client.closeItems({agentIds,terminalIds:[]});
		return {done:result.agents.filter(a=>a.archivedAt && selected.has(a.agentId)).length};
	});
}
