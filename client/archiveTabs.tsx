import { createContext, useContext } from "react";
import { Pressable, Text } from "react-native";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useLabels } from "./i18n";

export const OpenCleaner = createContext<(id:string)=>void>(()=>{});
export function ArchiveTabs({ workspaceId, theme, phone }: {
	workspaceId:string; theme:PluginSidebarViewProps["theme"]; phone:boolean;
}) {
	const open = useContext(OpenCleaner);
	const {t} = useLabels();
	return <Pressable testID="mira-archive-tabs" accessibilityRole="button" onPress={()=>open(workspaceId)}
		style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:8,
			minHeight:phone ? 44 : 30,borderRadius:7,backgroundColor:pressed ? theme.colors.surface2 : "transparent"})}>
		<Icon name="BrushCleaning" size={14} color={theme.colors.foregroundMuted}/>
		<Text style={{fontSize:theme.fontSize?.sm ?? 11,color:theme.colors.foreground}}>{t("archiveBatch")}</Text>
	</Pressable>;
}
