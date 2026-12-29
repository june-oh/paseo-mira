import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon, Modal, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { useLabels } from "./i18n";

type Row = { id: string; title: string | null; path?: string; pinned?: boolean };

export function BatchArchive<T extends Row>({ theme, spaces = false, items, close, archive }: {
	theme: PluginSidebarViewProps["theme"]; spaces?: boolean; items: readonly T[];
	close(): void; archive(selected: T[], progress: (processed: number) => void): Promise<number>;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const c = theme.colors;
	const [chosen, setChosen] = useState(() => new Set(items.map(item => item.id)));
	const [confirm, setConfirm] = useState(false);
	const [processed, setProcessed] = useState<number | null>(null);
	const running = useRef(false);
	const all = chosen.size === items.length;
	const count = chosen.size;
	const prefix = spaces ? "mira-clean" : "mira-archive";
	const start = async () => {
		if (running.current || !count) return;
		running.current = true;
		setProcessed(0);
		try {
			const archived = await archive(items.filter(item => chosen.has(item.id)), setProcessed);
			toast.show(t("tabsArchived", { count: archived, skipped: count - archived }));
		} catch { toast.error(t("actionFailed")); }
		finally { close(); }
	};
	const cancel = () => {
		if (running.current) return;
		if (confirm) setConfirm(false);
		else close();
	};
	return <Modal open title={t(spaces ? "cleanSpaces" : "archiveTabs")} onOpenChange={open => { if (!open) cancel(); }}>
		<Modal.Content scrollable={false} contentContainerStyle={{ padding:16, gap:12 }}>
			{processed !== null ? <View testID="mira-archive-progress" accessibilityLiveRegion="polite" style={{gap:12,paddingVertical:12}}>
				<View style={{flexDirection:"row",alignItems:"center",gap:10}}>
					<ActivityIndicator size="small" color={c.accent}/>
					<Text style={{flex:1,color:c.foreground,fontWeight:"600"}}>{t("archiving")}</Text>
					<Text style={{color:c.foreground,fontVariant:["tabular-nums"]}}>{processed} / {count}</Text>
				</View>
				<View accessibilityRole="progressbar" accessibilityLabel={t("archiving")} accessibilityValue={{min:0,max:count,now:processed}}
					style={{height:6,borderRadius:3,backgroundColor:c.surface2,overflow:"hidden"}}>
					<View style={{height:6,width:`${100 * processed / count}%`,backgroundColor:c.accent}}/>
				</View>
				{processed < count && <Text numberOfLines={1} style={{color:c.foregroundMuted}}>{items.filter(item => chosen.has(item.id))[processed]?.title}</Text>}
			</View> : <>
				{confirm ? <Text testID="mira-archive-question" style={{color:c.foreground,fontSize:16,lineHeight:24}}>
					{t(spaces ? "cleanConfirm" : "archiveConfirm", {count})}
				</Text> : <>
					<Text style={{color:c.foreground}}>{t(!items.length ? "cleanEmpty" : spaces ? "cleanHint" : "archiveGuard")}</Text>
					{items.length > 0 && <Pressable testID={prefix+"-all"} accessibilityRole="button"
						onPress={() => setChosen(new Set(all ? [] : items.map(i => i.id)))}
						style={{minHeight:40,flexDirection:"row",alignItems:"center",gap:8}}>
						<Icon name={all ? "SquareCheck" : "Square"} size={18} color={c.foreground}/>
						<Text style={{color:c.foreground,fontWeight:"600"}}>{t(all ? "cleanNone" : "cleanAll")} · {count}/{items.length}</Text>
					</Pressable>}
					{items.length > 0 && <ScrollView style={{flexShrink:1,flexGrow:0}} keyboardShouldPersistTaps="handled">
						{items.map(item => {
							const checked = chosen.has(item.id);
							return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{checked}}
								onPress={() => setChosen(old => {
									const next = new Set(old);
									if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
									return next;
								})}
								style={{flexDirection:"row",gap:8,alignItems:"center",minHeight:48,paddingVertical:6,borderTopWidth:1,borderTopColor:c.border}}>
								<Icon name={checked ? "SquareCheck" : "Square"} size={18} color={checked ? c.accent : c.foregroundMuted}/>
								<View style={{flex:1,gap:2}}>
									<Text style={{color:c.foreground}}>{item.title || item.id}{item.pinned ? " · "+t("pinned") : ""}</Text>
									{!!item.path && <Text style={{color:c.foregroundMuted,fontSize:12}}>{item.path}</Text>}
								</View>
							</Pressable>;
						})}
					</ScrollView>}
				</>}
				<View key={confirm ? "confirm" : "select"} style={{flexDirection:"row",gap:10}}>
					<Pressable accessibilityRole="button" testID={prefix+"-cancel"} onPress={cancel}
						style={{flex:1,minHeight:44,justifyContent:"center",alignItems:"center",backgroundColor:c.surface2,borderRadius:8}}>
						<Text style={{color:c.foreground}}>{t("cancel")}</Text>
					</Pressable>
					{items.length > 0 && <Pressable accessibilityRole="button" testID={prefix+(confirm ? "-confirm" : "-submit")} disabled={!count}
						onPress={() => confirm ? void start() : setConfirm(true)}
						style={{flex:1,minHeight:44,justifyContent:"center",alignItems:"center",backgroundColor:c.accent,borderRadius:8,opacity:count ? 1 : 0.45}}>
						<Text style={{color:c.accentForeground}}>{confirm ? t("archiveRow") : t("archiveCount",{count})}</Text>
					</Pressable>}
				</View>
			</>}
		</Modal.Content>
	</Modal>;
}
