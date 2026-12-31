import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform, Pressable, Text } from "react-native";
import { type WorkspaceRef, type AgentRef, type PluginSidebarViewProps, useActionHandler, useActionScope, useAgent, useAgents, useSettings, useWorkspace } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { previousChatSettings } from "../shared/classify";
import { displayTitle } from "../shared/tasks";
import { useLabels } from "./i18n";
import { previousId, visitTracker, type Visit } from "./visits";

const visit = visitTracker();
type Props = Pick<PluginSidebarViewProps, "theme" | "active"> & {
	phone: boolean; open: (chat: AgentRef) => void;
};

export function PreviousChat(props: Props) {
	const chat = props.active.agent;
	return chat ? <Tracked key={chat.hostId} {...props} chat={chat} /> : null;
}

function Tracked(props: Props & { chat: AgentRef }) {
	const { chat, active } = props;
	const state = useSettings(previousChatSettings);
	const workspace = useAgent(chat, a => a.background ? null : a.workspace.key);
	const [pending, setPending] = useState<Visit | null>(null);
	const writing = useRef(false);
	useLayoutEffect(() => {
		// Focus and workspace can arrive in different renders during navigation.
		if (!workspace || workspace !== active.workspace?.key) return;
		const next = visit(chat.hostId, chat.id);
		if (next) setPending(next);
	}, [chat.hostId, chat.id, workspace, active.workspace?.key]);
	useEffect(() => {
		if (!pending || writing.current || state.status !== "ready" || state.saving) return;
		writing.current = true;
		// Keep only the newest local transition while a write is in flight.
		void state.save(pending, state.revision).then(ok => {
			writing.current = false;
			setPending(latest => latest === pending ? null : latest);
			if (!ok) void state.reload();
		});
	}, [pending, state]);
	const id = previousId(pending ?? (state.status === "ready" ? state.values : null), chat.id);
	const [target] = useAgents({ where: a => a.id === id && a.hostId === chat.hostId && !a.background });
	return target ? <Row {...props} target={target} /> : null;
}

function SwapKey({ run }: { run: () => void }) {
	const scope = useActionScope("swap-chat");
	useActionHandler("swap-chat", run, { scope });
	return null;
}

function Row(props: Props & { target: AgentRef }) {
	const {target} = props;
	const { locale } = useLabels();
	const name = useAgent(target, a => a.title?.trim() || a.provider);
	const workspace = useAgent(target, a => a.workspace);
	return name && workspace ? <NamedRow {...props} workspace={workspace} title={displayTitle(name, locale)} /> : null;
}

function NamedRow({theme, phone, open, target, title, workspace}: Props & {target: AgentRef; title: string; workspace: WorkspaceRef}) {
	const { t } = useLabels();
	const space = useWorkspace(workspace, w => w.archivingAt || w.background ? null : w.title?.trim() || w.name);
	const [hover, setHover] = useState(false);
	const [focus, setFocus] = useState(false);
	if (!space) return null;
	const run = () => open(target);
	const c = theme.colors;
	return <>
		{typeof useActionScope === "function" && typeof useActionHandler === "function" && <SwapKey run={run} />}
		<Pressable testID="mira-previous" accessibilityRole="button" accessibilityLabel={t("previousChat") + ", " + title}
			ref={node => {
				if (Platform.OS === "web" && node && "setAttribute" in node && typeof node.setAttribute === "function")
					node.setAttribute("title", space + " / " + title);
			}}
			onPress={run} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
			onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
			style={({ pressed }) => ({ flexDirection:"row", alignItems:"center", gap:8, paddingHorizontal:12,
				minHeight:phone ? 44 : 35, marginHorizontal:phone ? 14 : 10, marginVertical:4, borderRadius:10,
				backgroundColor:pressed || hover || focus ? c.surface2 : c.surface1 })}>
			<Icon name="ArrowLeftRight" size={16} color={c.accent} />
			<Text numberOfLines={1} style={{flex:1, color:c.foreground, fontSize:theme.fontSize?.base ?? 13, fontWeight:"500"}}>{title}</Text>
			<Text numberOfLines={1} style={{color:c.foregroundMuted, fontSize:theme.fontSize?.sm ?? 11}}>{t("previousChat")}</Text>
		</Pressable>
	</>;
}
