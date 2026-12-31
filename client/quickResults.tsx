import { type ComponentRef, useLayoutEffect, useRef, useState } from "react";
import { Pressable, Text } from "react-native";
import { useActionHandler, useActionScope, useAgents, useAgent, useWorkspaces, useWorkspace, type WorkspaceRef, type AgentRef, type PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { searchKey, titleRank } from "./quickSearch";

type Props = {
	selected?: boolean; theme: PluginSidebarViewProps["theme"]; phone: boolean;
	openAgent: (ref: AgentRef) => void; openWorkspace: (ref: WorkspaceRef) => void;
};
function Hit({ selected, title, detail, press, theme, phone }: Pick<Props, "theme" | "phone" | "selected"> & {
	title: string; detail?: string; press: () => void;
}) {
	const c = theme.colors;
	const [hovered, hover] = useState(false);
	const [focused, focus] = useState(false);
	return <Pressable testID={selected ? "mira-key-selected" : undefined} accessibilityRole="button" accessibilityState={{selected:!!selected}} accessibilityLabel={detail ? title + " · " + detail : title} onPress={press}
		onHoverIn={() => hover(true)} onHoverOut={() => hover(false)} onFocus={() => focus(true)} onBlur={() => focus(false)}
		style={({ pressed }) => ({ minHeight: phone ? 44 : 36, paddingHorizontal: 10, gap: 8, flexDirection: "row", alignItems: "center", backgroundColor: selected || pressed || hovered || focused ? c.surface2 : "transparent" })}>
		<Icon name={detail ? "MessageSquare" : "Folder"} size={15} color={selected ? c.accent : c.foregroundMuted} />
		<Text numberOfLines={1} style={{flex:1, fontSize:13, color:c.foreground}}>{title}</Text>
		{detail && <Text numberOfLines={1} style={{maxWidth:"36%",fontSize:12,color:c.foregroundMuted}}>{detail}</Text>}
		{selected && <Icon name="CornerDownLeft" size={15} color={c.accent}/>}
	</Pressable>;
}
function SpaceHit({space, ...props}: Props & {space: WorkspaceRef}) {
	const title = useWorkspace(space, w => w.title?.trim() || w.name);
	return title ? <Hit {...props} title={title} press={() => props.openWorkspace(space)} /> : null;
}
function ChatHit({chat, ...props}: Props & {chat: AgentRef}) {
	const title = useAgent(chat, a => a.title);
	const space = useAgent(chat, a => a.workspace);
	return title && space ? <NamedChat {...props} chat={chat} title={title} space={space} /> : null;
}
function NamedChat({chat, title, space, ...props}: Props & {chat:AgentRef; title:string; space:WorkspaceRef}) {
	const label = useWorkspace(space, w => w.title?.trim() || w.name);
	return <Hit {...props} title={title} detail={label ?? ""} press={() => props.openAgent(chat)} />;
}
function ArrowKeys({move}: {move: (step:number) => void}) {
	const scope = useActionScope("hits");
	useActionHandler("next", () => move(1), {scope});
	useActionHandler("previous", () => move(-1), {scope});
	return null;
}

export function QuickResults({text, folded, keyboard, recent, choose, ...props}: Props & {
	keyboard:boolean; recent: AgentRef[]; choose:{current:(() => void) | null}; text:string; folded:ReadonlySet<string>}) {
	const q = searchKey(text);
	const spaces = useWorkspaces({
		where: w => !w.background && !w.archivingAt && !!titleRank(q,w.title,w.name),
		orderBy: (a,b) => titleRank(q,b.title,b.name) - titleRank(q,a.title,a.name),
	});
	const chats = useAgents({
		where: a => !a.background && (!a.parentAgentId || !!a.labels?.["paseo.parent-agent-id"]) && !folded.has(a.id) && !!titleRank(q,a.title),
		orderBy: (a,b) => titleRank(q,b.title) - titleRank(q,a.title) || (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""),
	});
	const list = useRef<ComponentRef<typeof ScrollView>>(null);
	const [selected, select] = useState<string | null>(null);
	const hits = [...spaces.slice(0,8), ...(q ? chats : recent).slice(0,8)];
	const index = hits.findIndex(hit => hit.key === selected);
	function move(step:number) {
		const next = index < 0 ? (step > 0 ? 0 : hits.length-1) : (index + step + hits.length) % hits.length;
		select(hits[next].key);
		list.current?.scrollTo({y: Math.max(0,next-2)*44, animated:false});
	}
	useLayoutEffect(() => {
		if (!keyboard) select(null);
		const hit = hits[index];
		// A result that vanished must never turn Return into a question.
		choose.current = keyboard && selected ? () => {
			if (!hit) return select(null);
			if (hit.kind === "workspace") props.openWorkspace(hit);
			else props.openAgent(hit);
		} : null;
		return () => { choose.current = null; };
	});
	if (!hits.length) return null;
	return <ScrollView ref={list} testID="mira-quick-results" keyboardShouldPersistTaps="handled" nestedScrollEnabled
		style={{marginTop:4,maxHeight:props.phone ? 176 : 180,flexGrow:0,borderRadius:10,backgroundColor:props.theme.colors.surface1}}>
		{keyboard && typeof useActionScope === "function" && typeof useActionHandler === "function" && <ArrowKeys move={move}/>}
		{hits.map(hit => hit.kind === "workspace"
			? <SpaceHit key={hit.key} {...props} selected={selected === hit.key} space={hit}/>
			: <ChatHit key={hit.key} {...props} selected={selected === hit.key} chat={hit}/>)}
	</ScrollView>;
}
