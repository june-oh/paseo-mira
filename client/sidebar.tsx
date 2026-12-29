import { useCleaner } from "./cleaner";
import { ArchiveTabs } from "./archiveTabs";
import { delegated } from "./delegated";
import { RowGesture } from "./rowGesture";
import { displayTitle, matchesTask, sidebarTitle } from "../shared/tasks";
import { useLabels, suggestionError, type Translate } from "./i18n";
import { findMarks } from "./findMarks";
import { LOGO_TABS, WORK_GROUPS, WORK_TAB, onePerDrawing, tabOf } from "../shared/iconTabs";
import { OrderedList } from "./order";
import { move } from "../shared/pins";
import { PinOrderButton, usePinOrder } from "./pins";
import { markBox, markPalette, themeSvg, markPaletteForLogo } from "./marks";
import { topics } from "../shared/topics";
import { useRecentDays } from "./appearance";
import { isRecent } from "./recency";
import { agentTabMenu, workspaceMenu } from "./workspaceMenu";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { usePluginHeader } from "./pluginHeader";
import { questions } from "../shared/questions";
import { seenMarks, seenSettings } from "../shared/seen";
import { GREEN } from "./asked";
import { Questions, noRequests, type Requests } from "./requests";
import { SideWork } from "./sideWork";
import { Btw } from "./btw";
import { Inline, InlineBody, isInline, usePeek, type Handled } from "./inline";
import { activityOf, stableRows, keepViewed, splitMade, RECENT_PAGE, recentByMessage, singleOpenChats } from "./activity";
import type { PluginAgentSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import {
	type AgentRef,
	type PluginSidebarViewProps,
	useAgent,
	useAgents,
	useRpc, useSubscription,
	type WorkspaceRef,
	usePaseo,
	useWorkspace,
	useWorkspaceLayout,
	useWorkspaces,
	useSettings,
} from "@getpaseo/plugin/client";
import { copyText, Icon, Modal, ProjectIcon, ProviderIcon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { createContext, useContext, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { BRANDS, SERVICE_GROUPS } from "../shared/brands";
import { chatChoices } from "../shared/routing";
import { classifyOne, listChatModels, retitleChat, retitleWorkspace } from "../shared/classify";
import { CATEGORIES, CATEGORY_NAMES, type WorkspaceIconChoice, brandOf, chatIcon, pickIcon, readList } from "../shared/catalog";

type Theme = PluginSidebarViewProps["theme"];
type Snapshot = PluginWorkspaceSnapshot;

const ICON = 16;
// 펼치기 화살표 자리. 화살표가 없는 행도 비워 둬서 시간 열을 맞춘다.
const FOLD = 22;
// 파세오 글자 크기 설정(Interface size)을 따른다
function fs(theme: Theme) {
	return { title: theme.fontSize?.base ?? 13, meta: theme.fontSize?.sm ?? 11 };
}
const BLUE = "#699bd1";
const BACKGROUND = "#a095cd";
const backgroundRing = { width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderStyle: "dashed", borderColor: BACKGROUND } as const;


function recency(item: Snapshot): string {
	return item.lastPromptAt ?? item.statusEnteredAt ?? item.createdAt ?? "";
}

function byRecent(a: Snapshot, b: Snapshot): number {
	const left = recency(a);
	const right = recency(b);
	return left < right ? 1 : left > right ? -1 : 0;
}

function ago(iso: string | null, t: Translate, locale: string): string {
	if (!iso) return "";
	const then = new Date(iso);
	const sec = Math.max(0, (Date.now() - then.getTime()) / 1000);
	if (sec < 60) return t("now");
	if (sec < 3600) return `${Math.floor(sec / 60)}${t("minute")}`;
	if (sec < 86400) return `${Math.floor(sec / 3600)}${t("hour")}`;
	if (sec < 7 * 86400) return `${Math.floor(sec / 86400)}${t("day")}`;
	return then.toLocaleDateString(locale, { month: "short", day: "numeric" });
}

function useNow(ms: number) {
	const [now, tick] = useState(Date.now);
	useEffect(() => {
		const id = setInterval(() => tick(Date.now()), ms);
		return () => clearInterval(id);
	}, [ms]);
	return now;
}

// ---------- 아이콘 ----------
/** A logo that keeps its own colors. White is the only ground that works for all of them. */
function OwnMark({ svg, size }: { svg: string; size: number }) {
	return (
		<View style={{ width: size, height: size, borderRadius: Math.round(size / 4), backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}>
			<Icon icon={{ svg }} size={Math.round(size * 0.82)} />
		</View>
	);
}

function IconTile({ choice, size, theme }: { choice: WorkspaceIconChoice; size: number; theme: Theme }) {
	const spec = choice.kind === "cat" ? CATEGORIES[choice.name] : choice.kind === "topic" ? topics.find((t) => t.name === choice.name) : undefined;
	const slug = choice.kind === "brand" ? choice.slug.toLowerCase() : "";
	const brand = slug ? brandOf(slug) : undefined;
	const svg = brand?.svg;
	if (svg && brand.own) return <OwnMark svg={svg} size={size} />;
	const name = spec?.icon ?? (svg ? slug : "Folder");
	const { tile, ink } = markPalette(theme.colors, name, spec?.color ?? (svg ? svg.match(/fill="(#[a-f0-9]{6})"/i)?.[1] : undefined));
	const { width, x, y } = markBox(name, size, !!svg);
	return (
		<View style={{ width: size, height: size, borderRadius: Math.round(size / 4), backgroundColor: tile, alignItems: "center", justifyContent: "center" }}>
			<View style={{ width, height: width, transform: [{ translateX: x + 0.5 }, { translateY: y - 0.15 }], alignItems: "center", justifyContent: "center" }}>
				{svg ? <Icon icon={{ svg: themeSvg(svg) }} size={width} color={ink} /> : <Icon name={name} size={width} color={ink} />}
			</View>
		</View>
	);
}

function StatusMark({ indicator, ring }: { indicator: Snapshot["indicator"]; ring: string }) {
	const base = { position: "absolute" as const, right: -4, bottom: -4, alignItems: "center" as const, justifyContent: "center" as const };
	if (indicator === "running") {
		return (
			<View style={[base, { width: 10, height: 10, borderRadius: 5, backgroundColor: ring }]}>
				<View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: "rgba(92,170,246,0.35)", alignItems: "center", justifyContent: "center" }}>
					<View style={{ width: 4.5, height: 4.5, borderRadius: 3, backgroundColor: BLUE }} />
				</View>
			</View>
		);
	}
	if (indicator === "waiting") {
		return (
			<View style={[base, { width: 9, height: 9, borderRadius: 5, backgroundColor: ring }]}>
				<View style={backgroundRing} />
			</View>
		);
	}
	const color = indicator === "attention" ? GREEN : indicator === "needs_input" ? "#d5a15a" : indicator === "failed" ? "#d77970" : null;
	if (!color) return null;
	return (
		<View style={[base, { width: 8, height: 8, borderRadius: 4, backgroundColor: ring }]}>
			<View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
		</View>
	);
}

// ---------- 배지 줄: 분류 이름 │ 아이콘에 안 쓴 서비스 ----------
function BadgeLine({ cats, brands, iconChoice, theme }: { cats: string[]; brands: string[]; iconChoice: WorkspaceIconChoice; theme: Theme }) {
	const { term } = useLabels();
	const rest = brands.filter((slug) => !(iconChoice.kind === "brand" && iconChoice.slug.toLowerCase() === slug.toLowerCase()));
	const muted = theme.colors.foregroundMuted;
	if (!cats.length && !rest.length) return null;
	return (
		<View style={{ flexDirection: "row", alignItems: "center", marginTop: 2, gap: 6, overflow: "hidden" }}>
			{cats.map((name) => (
				<View key={name} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
					<Icon name={CATEGORIES[name].icon} size={fs(theme).meta} color={muted} />
					<Text numberOfLines={1} style={{ fontSize: fs(theme).meta, lineHeight: Math.round(fs(theme).meta * 1.3), color: muted }}>{term(name)}</Text>
				</View>
			))}
			{cats.length && rest.length ? <View style={{ width: 1, height: 8, backgroundColor: theme.colors.border }} /> : null}
			{rest.map((slug) => {
				const brand = brandOf(slug);
				return (
					<View key={slug} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
						{brand?.svg && brand.own ? <OwnMark svg={brand.svg} size={fs(theme).meta + 2} /> : brand?.svg ? <Icon icon={{ svg: themeSvg(brand.svg) }} size={fs(theme).meta} color={markPalette(theme.colors, slug.toLowerCase()).ink} /> : null}
						<Text numberOfLines={1} style={{ fontSize: fs(theme).meta, lineHeight: Math.round(fs(theme).meta * 1.3), color: muted }}>{brand?.label ?? slug}</Text>
					</View>
				);
			})}
		</View>
	);
}

// ---------- 아이콘 바꾸기 창 ----------
function Chip({ on, label, onPress, theme, children }: { on: boolean; label: string; onPress: () => void; theme: Theme; children?: React.ReactNode }) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ selected: on }}
			accessibilityLabel={label}
			onPress={onPress}
			style={{
				flexDirection: "row",
				alignItems: "center",
				gap: 5,
				height: 26,
				paddingHorizontal: 9,
				borderRadius: 13,
				borderWidth: 1,
				borderColor: on ? theme.colors.accent : theme.colors.border,
				backgroundColor: on ? theme.colors.surface2 : "transparent",
			}}
		>
			{children}
			<Text style={{ fontSize: 12, color: on ? theme.colors.foreground : theme.colors.foregroundMuted }}>{label}</Text>
		</Pressable>
	);
}

const workDrawing = (key: string) => {
	const [kind, name] = key.split(":", 2);
	return (kind === "cat" ? CATEGORIES[name]?.icon : topics.find((topic) => topic.name === name)?.icon) ?? key;
};
// The services page has no work icons, so it opens on the first service in use.
function serviceTab(brands: string[]) {
	const tab = tabOf(brands.length ? "brand:" + brands[0] : null, SERVICE_GROUPS);
	return tab === WORK_TAB ? Object.keys(LOGO_TABS)[0] : tab;
}

function toggle(list: string[], value: string): string[] {
	return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function logoBacking(svg: string) {
	const ink = svg.match(/fill="(#[a-f0-9]{6})"/i)?.[1];
	return ink && markPaletteForLogo(ink) ? "#272a2f" : "#e2e6ec";
}

const ServiceMark = memo(function ServiceMark({ slug, selected, choose, hint, theme }: {
	slug: string; selected: boolean; choose: (slug: string) => void; hint: (name: string) => void; theme: Theme;
}) {
	const item = BRANDS[slug];
	if (!item.svg) return null;
	return <Pressable accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected }}
		onHoverIn={() => hint(item.label)} onHoverOut={() => hint("")} onFocus={() => hint(item.label)} onBlur={() => hint("")}
		onPress={() => choose(slug)}
		style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, borderWidth: 2,
			borderColor: selected ? theme.colors.accent : "transparent", backgroundColor: selected ? theme.colors.surface2 : "transparent" }}>
		<View style={{ width: 28, height: 28, borderRadius: 7, backgroundColor: item.own ? "#ffffff" : logoBacking(item.svg), alignItems: "center", justifyContent: "center" }}>
			<Icon icon={{ svg: item.svg }} size={19} color="#202124" />
		</View>
	</Pressable>;
});

function IconPicker({
	reference,
	title,
	chat,
	initial,
	theme,
	onClose,
}: {
	reference?: WorkspaceRef;
	/** Set for a chat's own icon. A chat has no categories or services. */
	chat?: AgentRef;
	title: string;
	initial: { icon: string | null; category: string[]; brand: string[] };
	theme: Theme;
	onClose: () => void;
}) {
	const { t, term } = useLabels();
	const paseo = usePaseo();
	const toast = useToast();
	const [icon, setIcon] = useState<string | null>(initial.icon);
	const [category, setCategory] = useState<string[]>(initial.category);
	const [brand, setBrand] = useState<string[]>(initial.brand);
	const [page, setPage] = useState<"icon" | "category" | "service">("icon");
	const [search, setSearch] = useState("");
	const [tab, setTab] = useState(() => tabOf(initial.icon, SERVICE_GROUPS));
	const [hint, setHint] = useState("");
	const query = search.trim();
	const matchingTasks = CATEGORY_NAMES.filter(name => matchesTask(name, query));
	const tabs = page === "icon" ? [WORK_TAB, ...Object.keys(LOGO_TABS)] : Object.keys(LOGO_TABS);
	// A search looks through every capsule.
	const sections = useMemo(() => {
		const marks = new Set(query ? findMarks(SERVICE_GROUPS, BRANDS, "", query, term) : []);
		const logos = (query ? Object.keys(SERVICE_GROUPS) : LOGO_TABS[tab] ?? [])
			.map((name) => ({ id: "logo:" + name, name, keys: SERVICE_GROUPS[name].filter((slug) => !query || marks.has(slug)).map((slug) => "brand:" + slug) }));
		const work = page !== "icon" || (!query && tab !== WORK_TAB) ? [] : Object.entries(WORK_GROUPS).map(([name, keys]) => ({
			id: "work:" + name, name,
			keys: onePerDrawing(keys.filter((key) => {
				const label = key.slice(key.indexOf(":") + 1);
				return !query || matchesTask(label, query) || term(label).toLowerCase().includes(query.toLowerCase());
			}), workDrawing, initial.icon),
		}));
		return [...work, ...logos].filter(({ keys }) => keys.length);
	}, [tab, query, page, t, initial.icon]);
	const found = sections.flatMap(({ keys }) => keys);
	const choose = useCallback((slug: string) => {
		if (page === "icon") setIcon((old) => old === "brand:" + slug ? null : "brand:" + slug);
		else setBrand((list) => list.some((b) => b.toLowerCase() === slug) ? list.filter((b) => b.toLowerCase() !== slug) : [...list, slug]);
	}, [page]);
	const [confirmAI, setConfirmAI] = useState(false);
	const [saving, setSaving] = useState(false);
	const suggest = useRpc(classifyOne);
	const retitle = useRpc(retitleWorkspace);
	const renameChat = useRpc(retitleChat);
	const [renaming, setRenaming] = useState(false);
	async function rename() {
		setRenaming(true);
		try {
			const result = chat ? await renameChat({ agentId: chat.id }) : reference && await retitle({ workspaceId: reference.id });
			if (result) toast.show(t("retitled", result));
		} catch (error) {
			toast.error(suggestionError(t, error instanceof Error ? error.message : String(error)));
		} finally {
			setRenaming(false);
		}
	}
	const [suggestion, setSuggestion] = useState<"busy" | { model: string } | { error: string } | null>(null);
	const thinking = suggestion === null ? null : suggestion === "busy" ? t("picking")
		: "model" in suggestion ? t("picked", suggestion) : t("pickError") + " · " + suggestionError(t, suggestion.error);

	async function askModel() {
		if (!reference) return;
		setSuggestion("busy");
		try {
			const r = await suggest({ workspaceId: reference.id, apply: false });
			setCategory(old => old === category ? r.category : old);
			setBrand(old => old === brand ? r.brand : old);
			setSuggestion({ model: r.model });
		} catch (error) {
			setSuggestion({ error: error instanceof Error ? error.message : String(error) });
		}
	}
	const preview = chat ? chatIcon(title, icon) : pickIcon({ title, icon, category, brand });
	const label = { fontSize: 11, fontWeight: "600" as const, color: theme.colors.foregroundMuted, marginBottom: 8 };

	async function save() {
		setSaving(true);
		try {
			if (chat) await paseo.agents.ref(chat.id).setMetadata({ miraIcon: icon });
			else if (reference) await paseo.workspaces.ref(reference.id).setMetadata({ icon, category, brand, classifiedBy: "manual" });
			onClose();
		} catch (error) {
			toast.error(`${t("saveError")}: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			setSaving(false);
		}
	}

	const tileButton = (key: string, choice: WorkspaceIconChoice, name: string) => {
		const on = icon === key;
		return (
			<Pressable
				key={key}
				accessibilityRole="button"
				accessibilityLabel={`${term(name)} ${t("icon")}`}
				accessibilityState={{ selected: on }}
				onHoverIn={() => setHint(name)} onHoverOut={() => setHint("")} onPress={() => setIcon(on ? null : key)}
				style={{ width: 40, height: 40, borderRadius: 9, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: on ? theme.colors.accent : "transparent" }}
			>
				<IconTile choice={choice} size={28} theme={theme} />
			</Pressable>
		);
	};

	return (
		<Modal title={t(chat ? "edit" : "picker")} open onOpenChange={(open) => (open ? null : onClose())}>
			<Modal.Content contentContainerStyle={{ gap: 11, padding: 18 }}>
				{/* On a phone the two buttons move to their own line, so the title stays readable. */}
				<View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
					{preview.kind === "none" ? <Icon name="MessageSquareText" size={22} color={theme.colors.foregroundMuted} /> : <IconTile choice={preview} size={28} theme={theme} />}
					<Text numberOfLines={1} style={{ flex: 1, minWidth: 190, fontSize: 14, fontWeight: "600", color: theme.colors.foreground, opacity: renaming ? 0.5 : 1 }}>{title}</Text>
					<View style={{ flexDirection: "row", gap: 8 }}>
					<Pressable accessibilityRole="button" accessibilityLabel={t(chat ? "retitle" : "retitleWorkspace")} accessibilityState={{ busy: renaming }} disabled={renaming} onPress={() => void rename()}
						style={{ flexDirection: "row", alignItems: "center", gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border, opacity: renaming ? 0.5 : 1 }}>
						<Icon name="PencilLine" size={13} color={theme.colors.foregroundMuted} />
						<Text style={{ fontSize: 12, color: theme.colors.foreground }}>{t("renameShort")}</Text>
					</Pressable>
					{!chat && <Pressable accessibilityRole="button" accessibilityLabel={t("askLabel")} disabled={suggestion === "busy"} onPress={() => setConfirmAI(v => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border }}>
						<Icon name="Sparkles" size={13} color={theme.colors.foregroundMuted} />
						<Text style={{ fontSize: 12, color: theme.colors.foreground }}>{t("ask")}</Text>
					</Pressable>}
					</View>
				</View>
				{confirmAI && <View style={{ gap: 6, padding: 10, borderRadius: 8, backgroundColor: theme.colors.surface1 }}>
					<Text style={{ fontSize: 12, color: theme.colors.foreground }}>{t("privacy")}</Text>
					<Pressable accessibilityRole="button" onPress={() => { setConfirmAI(false); void askModel(); }}
						style={{ alignSelf: "flex-end", padding: 7 }}>
						<Text style={{ fontSize: 13, color: theme.colors.accent }}>{t("ask")}</Text>
					</Pressable>
				</View>}
				{thinking ? <Text style={{ fontSize: 12, color: theme.colors.foregroundMuted }}>{thinking}</Text> : null}
				{!chat && <View style={{ flexDirection: "row", gap: 4, padding: 3, borderRadius: 9, backgroundColor: theme.colors.surface1 }}>
					{(["icon", "category", "service"] as const).map((id, i) => (
						<Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: page === id }}
							onPress={() => { setPage(id); setSearch(""); setHint(""); setTab(id === "service" ? serviceTab(brand) : tabOf(icon, SERVICE_GROUPS)); }}
							style={{ flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 7, backgroundColor: page === id ? theme.colors.surface2 : "transparent" }}>
							<Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: page === id ? theme.colors.foreground : theme.colors.foregroundMuted }}>
								{[t("primary"), `${t("categories")} ${category.length}`, `${t("services")} ${brand.length}`][i]}
							</Text>
						</Pressable>
					))}
				</View>}
					<View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: theme.colors.border, borderRadius: 7 }}>
					<TextInput value={search} onChangeText={setSearch} placeholder={page === "category" ? t("categories") + " · " + t("search") : t("search") + "   C++, PyTorch, CUDA, Claude…"} accessibilityLabel={t("search")}
						placeholderTextColor={theme.colors.foregroundMuted} style={{ flex: 1, minWidth: 0, minHeight: 32, paddingHorizontal: 10, borderWidth: 0, color: theme.colors.foreground, fontSize: 13 }} />
					{search.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={t("clear")} onPress={() => { setSearch(""); setHint(""); }}
						style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
						<Icon name="X" size={15} color={theme.colors.foregroundMuted} />
					</Pressable>}
					</View>
				{page === "category" ? <ScrollView style={{ maxHeight: 310, flexGrow: 0 }}><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
					{matchingTasks.map((name) => <Chip key={name} on={category.includes(name)} label={term(name)} theme={theme} onPress={() => setCategory((list) => toggle(list, name))}>
						<Icon name={CATEGORIES[name].icon} size={13} color={markPalette(theme.colors, name, CATEGORIES[name].color).ink} />
					</Chip>)}
				{!matchingTasks.length && <Text style={label}>{t("empty")}</Text>}
				</View></ScrollView> : <>
					<View accessibilityRole="tablist" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
						{tabs.map((name) => {
							const on = !query && tab === name;
							return <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: on }}
								onPress={() => { setTab(name); setSearch(""); setHint(""); }}
								style={{ height: 30, justifyContent: "center", paddingHorizontal: 12, borderRadius: 15, backgroundColor: on ? theme.colors.accent : theme.colors.surface2 }}>
								<Text style={{ fontSize: 12, fontWeight: "600", color: on ? theme.colors.accentForeground : theme.colors.foreground }}>{term(name)}</Text>
							</Pressable>;
						})}
					</View>
					{page === "service" && brand.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
						{brand.map((slug) => <Chip key={slug} on label={brandOf(slug)?.label ?? slug} theme={theme} onPress={() => setBrand((list) => toggle(list, slug))}>
							<Icon name="X" size={11} color={theme.colors.foreground} />
						</Chip>)}
					</View>}
					<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
						<Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: theme.colors.foreground }}>{term(hint) || (query && found.length === 1 ? BRANDS[found[0].slice(6)]?.label ?? "" : "") ||
							(page === "icon" ? t("primary") + " · " + (icon?.startsWith("brand:") ? brandOf(icon.slice(6))?.label : term(icon?.split(":")[1] ?? "") || t("auto")) : t("multiple"))}</Text>
						{page === "icon" && <Pressable accessibilityRole="button" accessibilityLabel={t("chooseAuto")} accessibilityState={{ selected: icon === null }} onPress={() => setIcon(null)}
							style={{ height: 28, justifyContent: "center", paddingHorizontal: 11, borderRadius: 14, borderWidth: 1, borderColor: icon === null ? theme.colors.accent : theme.colors.border, backgroundColor: icon === null ? theme.colors.surface2 : "transparent" }}>
							<Text style={{ fontSize: 12, color: theme.colors.foreground }}>{t("auto")}</Text>
						</Pressable>}
					</View>
					<ScrollView key={tab + ":" + query + page} style={{ height: 278, flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingRight: 5 }}>
						{!sections.length && <Text style={label}>{t("empty")}</Text>}
						{sections.map(({ id: section, name, keys }) => <View key={section} style={{ gap: 4 }}>
							<Text accessibilityRole="header" style={{ fontSize: 11, fontWeight: "600", color: theme.colors.foregroundMuted }}>{term(name)}</Text>
							<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 2 }}>
								{keys.map((key) => {
									const [kind, id] = key.split(":", 2);
									if (kind !== "brand") return tileButton(key, { kind: kind as "topic" | "cat", name: id }, id);
									return <ServiceMark key={key} slug={id} theme={theme} hint={setHint} choose={choose}
										selected={page === "icon" ? icon === key : brand.some((b) => b.toLowerCase() === id)} />;
								})}
							</View>
						</View>)}
					</ScrollView>
				</>}
				<View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
					<Pressable accessibilityRole="button" onPress={onClose} style={{ height: 32, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border, justifyContent: "center" }}>
						<Text style={{ fontSize: 13, color: theme.colors.foreground }}>{t("cancel")}</Text>
					</Pressable>
					<Pressable accessibilityRole="button" disabled={saving} onPress={() => void save()} style={{ height: 32, paddingHorizontal: 16, borderRadius: 8, backgroundColor: theme.colors.accent, justifyContent: "center", opacity: saving ? 0.6 : 1 }}>
						<Text style={{ fontSize: 13, fontWeight: "600", color: theme.colors.accentForeground }}>{saving ? t("saving") : t("save")}</Text>
					</Pressable>
				</View>
			</Modal.Content>
		</Modal>
	);
}

// ---------- 에이전트 줄 ----------
function agentRecent(a: PluginAgentSnapshot, b: PluginAgentSnapshot): number {
	return a.lastActivityAt < b.lastActivityAt ? 1 : a.lastActivityAt > b.lastActivityAt ? -1 : 0;
}

type SessionListProps = {
	card?: boolean;
	simple: boolean;
	group?: string;
	sessions: readonly AgentRef[];
	activeKey: string | null;
	theme: Theme;
	onOpen: (ref: AgentRef) => void;
};

const PhoneActions = createContext<{current: (() => void) | null} | null>(null);
type RowPanel = "menu" | "archive" | "move";
type PinMove = { index: number; last: number; shift(to: number): void };
function useRowMenu(reorder = false) {
	const trayWidth = RowGesture.limit + (reorder ? RowGesture.button : 0);
	const owner = useContext(PhoneActions);
	const { t } = useLabels();
	const [width, setWidth] = useState(0);
	const [panel, setPanel] = useState<RowPanel | null>(null);
	const gesture = useRef(new RowGesture()).current;
	const close = useCallback(() => setWidth(0), []);
	useEffect(() => {
		close();
		if (!reorder) setPanel(current => current === "move" ? null : current);
	}, [close, reorder]);
	useEffect(() => () => {
		if (owner?.current === close) owner.current = null;
	}, [owner, close]);
	function reveal(distance: number) {
		if (!owner) return;
		if (distance && owner.current !== close) {
			owner.current?.();
			owner.current = close;
		}
		setWidth(distance);
	}
	function show(next: RowPanel) { close(); setPanel(next); }
	const props: React.ComponentProps<typeof Pressable> = !owner || width === trayWidth ? {} : {
		accessibilityHint: t("rowHint"),
		onLongPress: () => { if (gesture.hold()) show("menu"); },
		onTouchStart: ({nativeEvent: e}) => {
			if (owner.current !== close) owner.current?.();
			gesture.start(e.touches[0]?.pageX ?? e.pageX, e.touches[0]?.pageY ?? e.pageY, e.touches.length);
		},
		onTouchMove: ({nativeEvent: e}) => {
			gesture.move(e.touches[0]?.pageX ?? e.pageX, e.touches[0]?.pageY ?? e.pageY, e.touches.length, trayWidth);
			// Keep the original touch target mounted until release.
			if (!gesture.canPress) reveal(Math.min(gesture.distance, trayWidth - 1));
		},
		onTouchEnd: () => {
			if (gesture.finish()) reveal(trayWidth);
			else if (!gesture.canPress && width < trayWidth) close();
		},
		onTouchCancel: () => { gesture.cancel(); close(); },
	};
	function press(action: () => void) {
		if (width === trayWidth) return close();
		if (owner && !gesture.canPress) return;
		if (width) close();
		else action();
	}
	return {width, props, press, close, trayWidth, panel, setPanel, show};
}

// Paseo's horizontal ScrollView blocks the parent drawer pan on native.
// Only an open menu owns horizontal swipes. Leave closed rows alone.
function RowTrack({ menu, children }: { menu: ReturnType<typeof useRowMenu>; children: React.ReactNode }) {
	const [viewport, setViewport] = useState(0);
	const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
	const { trayWidth } = menu;
	if (menu.width !== trayWidth) return <>{children}</>;
	return <ScrollView ref={scroll} horizontal nestedScrollEnabled directionalLockEnabled
		style={{flex:1, minWidth:0}} showsHorizontalScrollIndicator={false}
		bounces={false} keyboardShouldPersistTaps="handled"
		onLayout={e => setViewport(e.nativeEvent.layout.width)}
		contentContainerStyle={{flexDirection:"row",flexGrow:1,width:viewport ? viewport + trayWidth : undefined}}
		onScrollEndDrag={({nativeEvent}) => {
			if (nativeEvent.contentOffset.x >= 28 || (nativeEvent.velocity?.x ?? 0) > 0.5) menu.close();
			else scroll.current?.scrollTo({x:0,animated:true});
		}}
		onMomentumScrollEnd={({nativeEvent}) => {
			if (nativeEvent.contentOffset.x >= 28) menu.close();
		}}>
		{children}
	</ScrollView>;
}

type RowTarget = {pinMove?: PinMove; workspace: WorkspaceRef; pinned: boolean; newChat: () => void; edit: () => void} | {agent: AgentRef; edit: () => void};

// Named swipe actions. The phone's long press and More open the rest as a list with names.
function RowActions({ menu, theme, target }: { menu: ReturnType<typeof useRowMenu>; theme: Theme; target: RowTarget }) {
	const { t } = useLabels();
	const { width, trayWidth } = menu;
	const c = theme.colors;
	const action = (icon: string, label: string, press: () => void, color?: string) => {
		const { ink, tile } = color ? markPalette(c, icon, color) : { ink: c.foreground, tile: c.surface2 };
		return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={width < trayWidth} onPress={press}
			style={({ pressed }) => ({ width: RowGesture.button, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", gap: 1, backgroundColor: tile, opacity: pressed ? 0.75 : 1 })}>
			<Icon name={icon} size={16} color={ink} />
			<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 11, lineHeight: 13, fontWeight: "500", color: ink }}>{label}</Text>
		</Pressable>;
	};
	return <View style={{ width, overflow: "hidden", alignSelf: "stretch" }}>
		<View testID="mira-row-tray" style={{ width: trayWidth, flex: 1, flexDirection: "row", minHeight: 36, marginLeft: width - trayWidth, borderRadius: 8, overflow: "hidden" }}>
			{"workspace" in target
				? action("Plus", t("newChat"), () => { menu.close(); target.newChat(); }, "#5588de")
				: action("Archive", t("archiveRow"), () => menu.show("archive"), "#df7437")}
			{"workspace" in target && target.pinMove && action("ArrowUpDown", t("movePin"), () => menu.show("move"))}
			{action("Ellipsis", t("more"), () => menu.show("menu"))}
		</View>
	</View>;
}

function RowMenu({ title, theme, panel, setPanel, target }: {
	title: string; theme: Theme; panel: RowPanel; setPanel: (panel: RowPanel | null) => void; target: RowTarget;
}) {
	const { t } = useLabels();
	const toast = useToast();
	const paseo = usePaseo();
	const retitle = useRpc(retitleChat);
	const [busy, setBusy] = useState(false);
	const lock = useRef(false);
	const c = theme.colors;
	const run = async (fn: () => Promise<void>) => {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		try {
			await fn();
		} catch (error) {
			const message = error instanceof Error ? error.message : "";
			toast.error(message.includes("RADAR_") ? suggestionError(t, message) : t("actionFailed"));
		} finally {
			lock.current = false;
			setBusy(false);
			setPanel(null);
		}
	};
	const copy = (value: string) => run(async () => { await copyText(value); toast.show(t("copied")); });
	const archive = () => run(async () => {
		if ("workspace" in target) {
			const result = await paseo.workspaces.ref(target.workspace).archive();
			if (result.error || !result.archivedAt) throw Error("archive");
		} else {
			await paseo.agents.ref(target.agent).archive();
		}
	});
	// Let this sheet leave before the next one comes.
	const then = (next: () => void) => { setPanel(null); setTimeout(next, 300); };
	const item = (icon: string, label: string, press: () => void, color: string = c.foreground) =>
		<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={press}
			style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 12, borderRadius: 10, opacity: busy ? 0.6 : 1, backgroundColor: pressed ? c.surface2 : "transparent" })}>
			<Icon name={icon} size={19} color={color === c.foreground ? c.foregroundMuted : color} />
			<Text style={{ flex: 1, fontSize: 16, color }}>{label}</Text>
		</Pressable>;
	const red = c.statusDanger ?? "#d0563a";
	if (panel === "move") {
		if (!("workspace" in target && target.pinMove)) return null;
		const { index, last, shift } = target.pinMove;
		const go = (to: number) => { setPanel(null); shift(to); };
		return <Modal title={t("movePin")} open onOpenChange={open => { if (!open) setPanel(null); }}>
			<Modal.Content contentContainerStyle={{ gap: 0, paddingHorizontal: 8, paddingVertical: 6 }}>
				<Text numberOfLines={2} style={{ padding: 12, color: c.foregroundMuted }}>{title}</Text>
				{index > 1 && item("ArrowUpToLine", t("moveTop"), () => go(0))}
				{index > 0 && item("ArrowUp", t("moveUp"), () => go(index - 1))}
				{index < last && item("ArrowDown", t("moveDown"), () => go(index + 1))}
				{index < last - 1 && item("ArrowDownToLine", t("moveBottom"), () => go(last))}
			</Modal.Content>
		</Modal>;
	}
	return <Modal title={panel === "menu" ? title : t("archiveRow")} open onOpenChange={open => { if (!open && !busy) setPanel(null); }}>
		{panel === "menu" ? <Modal.Content contentContainerStyle={{ gap: 0, paddingHorizontal: 8, paddingVertical: 6 }}>
			{"workspace" in target ? <>
				{item("Plus", t("newChat"), () => then(target.newChat))}
				{target.pinMove && item("ArrowUpDown", t("movePin"), () => setPanel("move"))}
				{item(target.pinned ? "PinOff" : "Pin", t(target.pinned ? "unpin" : "pin"), () => void run(async () => { await paseo.workspaces.ref(target.workspace).setPinned(!target.pinned); }))}
				{item("Palette", t("edit"), () => then(target.edit))}
			</> : <>
				{item("Sparkles", t("retitle"), () => void run(async () => { toast.show(t("retitled", await retitle({ agentId: target.agent.id }))); }))}
				{item("Palette", t("edit"), () => then(target.edit))}
				{item("Copy", t("copyTitle"), () => void copy(title))}
				{item("Hash", t("copyId"), () => void copy(target.agent.id))}
			</>}
			<View style={{ height: 1, marginHorizontal: 12, marginVertical: 4, backgroundColor: c.border }} />
			{item("Archive", t("archiveRow"), () => setPanel("archive"), red)}
		</Modal.Content> : <Modal.Content contentContainerStyle={{gap:14,padding:18}}>
			<Text style={{color:c.foreground,fontWeight:"600"}}>{title}</Text>
			<Text style={{color:c.foregroundMuted}}>{t("workspace" in target ? "askWorkspace" : "askChat")}</Text>
			<View style={{flexDirection:"row",gap:10}}>
				<Pressable accessibilityRole="button" disabled={busy} onPress={() => setPanel(null)}
					style={{flex:1,minHeight:46,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:c.surface2}}>
					<Text style={{color:c.foreground}}>{t("cancel")}</Text>
				</Pressable>
				<Pressable accessibilityRole="button" disabled={busy} onPress={archive}
					style={{flex:1,minHeight:46,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:"#be4823"}}>
					<Text style={{color:"#fff",fontWeight:"600"}}>{t("archiveRow")}</Text>
				</Pressable>
			</View>
		</Modal.Content>}
	</Modal>;
}

const ShortNames = createContext<unknown>(null);
const OnPhone = createContext(false);
type IconMeta = { icon: string | null; category: string[]; brand: string[] };
type Folder = {title: string; choice: WorkspaceIconChoice; sent?: ReadonlyMap<string,string>; only?: { reference: WorkspaceRef; title: string; meta: IconMeta }};
const SessionRow = memo(function SessionRow({ reference, selected, last, theme, onOpen, simple, card, folder }: {
	folder?: Folder;
	card?: boolean;
	reference: AgentRef; simple: boolean; selected: boolean; last: boolean; theme: Theme; onOpen: (ref: AgentRef) => void;
}) {
	const { t, locale } = useLabels();
	const menu = useRowMenu();
	const [picking, setPicking] = useState(false);
	const names = useContext(ShortNames);
	const asking = useContext(Questions).get(reference.id);
	const agent = useAgent(reference, (a) => JSON.stringify({ title: a.title?.trim() || a.provider, btw: a.labels?.mira === "btw", activity: activityOf(a, asking), at: a.lastActivityAt, icon: a.metadata?.miraIcon ?? null }));
	const [hover, setHover] = useState(false);
	const inline = useContext(Inline);
	const stamp = useAgent(reference, a => a.lastActivityAt) ?? "";
	const peek = usePeek(reference, inline && inline.handled?.key !== reference.key ? inline.kind : null, stamp);
	const seen = useRef(false);
	const onPhone = useContext(OnPhone);
	if (!agent) return null;
	const data = JSON.parse(agent) as { btw: boolean; title: string; activity: Activity | null; at: string; icon: string | null };
	const own = chatIcon(data.title, data.icon);
	const choice = folder?.only || own.kind === "none" ? folder?.choice : own;
	// Keep the completed dot while the chat is open. It clears once you leave the chat.
	if (data.activity === "finished") seen.current = !onPhone;
	else if (data.activity !== null || !selected) seen.current = false;
	const activity = data.activity ?? (seen.current ? "finished" : null);
	const { foreground, foregroundMuted, surface1, surface2 } = theme.colors;
	const status = activity ? activityLabels[activity] : null;
	const color = selected ? foreground : foregroundMuted;
	const handled = inline?.handled?.key === reference.key ? inline.handled : null;
	const expanded = !!inline && !handled && inline.open === reference.key;
	const target: RowTarget = {agent:reference,edit:()=>setPicking(true)};
	const second = handled?.note ?? (inline && !expanded && peek.line ? peek.line : folder?.title);
	const row = (
		<View testID={`radar-session-${encodeURIComponent(JSON.stringify([reference.hostId, reference.id]))}`} style={{ flexDirection: "row", paddingLeft: folder ? 0 : (card ? 9 : 14) + ICON / 2, paddingRight: folder ? 0 : 7, overflow:"hidden" }}>
			{!folder && <View style={{ width: 16, opacity: 0.55 }}>
				<View style={{ flex: 1, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: foregroundMuted, marginRight: 3, borderBottomLeftRadius: last ? 4 : 0 }} />
				<View style={{ flex: 1, borderLeftWidth: last ? 0 : 1, borderColor: foregroundMuted }} />
			</View>}
			<RowTrack menu={menu}>
			{menu.width > 0 && <RowActions menu={menu} theme={theme} target={target} />}
			<Pressable accessibilityRole="button" accessibilityState={inline ? { selected, expanded } : { selected }}
				accessibilityLabel={`${t("session")} ${displayTitle(data.title, locale)}${folder ? ", " + folder.title : ""}${status ? ", " + t(status[0]) : ""}`}
				{...menu.props} onPress={() => menu.press(() => inline && inline.kind !== "finished" && inline.kind !== "followup" ? inline.toggle(expanded ? null : reference.key) : onOpen(reference))} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
				style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: folder ? 8 : 7, marginRight: menu.width === menu.trayWidth ? 0 : -menu.width, minHeight: folder ? (simple ? 36 : 44) : simple ? 22 : 28, paddingLeft: folder ? 8 : 6, paddingRight: card ? 9 : 9 + FOLD + 2, borderRadius: 6, backgroundColor: selected || (card && hover) ? surface2 : hover ? surface1 : "transparent" }}>
				{/* A phone opens the picker from the swipe tray, so a thumb on the icon still opens the chat. */}
				<Pressable accessibilityRole={onPhone ? undefined : "button"} accessibilityLabel={onPhone ? undefined : `${displayTitle(data.title, locale)} · ${t("edit")}`}
					disabled={onPhone} pointerEvents={onPhone ? "none" : "auto"} onPress={() => setPicking(true)} hitSlop={4}>
					{choice ? <IconTile choice={choice} size={folder ? 18 : 16} theme={theme} /> : <Icon name="MessageSquareText" size={13} color={color} />}
				</Pressable>
				<View style={{flex:1,minWidth:0,gap:2}}>
					<Text numberOfLines={1} style={{fontSize:fs(theme).meta + 1,
						color:folder ? foreground : color, fontWeight:selected ? "600" : "400"}}>
						{sidebarTitle(data.title, locale, names, reference.id)}
					</Text>
					{folder && <Text numberOfLines={1} style={{fontSize:fs(theme).meta,color:handled && !handled.quiet ? GREEN : foregroundMuted}}>{second}</Text>}
				</View>
				{status && !inline && (activity === "permission" || activity === "question" || activity === "followup") &&
					<Text numberOfLines={1} style={{ fontWeight: "700", fontSize: fs(theme).meta, color: status[1] }}>{t(status[0])}</Text>}
				{status && activity === "running" && <Icon name={status[2]} color={status[1]} size={13} />}
				{inline?.kind !== "finished" && inline?.kind !== "followup" && <StatusDot activity={activity} waiting={!!inline} />}
				<Text numberOfLines={1} style={{ fontSize: fs(theme).meta, color: foregroundMuted }}>{ago(folder?.sent?.get(reference.id) ?? data.at, t, locale)}</Text>
				{(inline?.kind === "finished" || inline?.kind === "followup") && <SeenButton label={`${t(inline.kind === "followup" ? "dismissFollowUp" : "seen")} · ${displayTitle(data.title, locale)}`} muted={foregroundMuted} delay={inline.sweep?.get(reference.key)} onPress={done => menu.press(() => done(() => inline.check([reference], inline.kind === "followup")))} />}
			</Pressable>
			</RowTrack>
			{data.btw && menu.width === 0 && <SideWork reference={reference} theme={theme} onOpen={onOpen} />}
			{menu.panel && <RowMenu title={data.title} theme={theme} panel={menu.panel} setPanel={menu.setPanel} target={target} />}
			{picking && (folder?.only
				? <IconPicker reference={folder.only.reference} title={folder.only.title} initial={folder.only.meta} theme={theme} onClose={() => setPicking(false)} />
				: <IconPicker chat={reference} title={data.title} initial={{ icon: data.icon, category: [], brand: [] }} theme={theme} onClose={() => setPicking(false)} />)}
		</View>
	);
	if (!expanded) return row;
	return <View style={{ borderRadius: 9, backgroundColor: surface2 }}>
		{row}
		<InlineBody reference={reference} theme={theme} peek={peek} onOpen={onOpen} />
	</View>;
});

// An empty ring with a quiet check. A tap fills it with green from the middle, then the chat leaves the list.
const FILL_MS = 170;
const GONE_MS = FILL_MS + 70;

function SeenButton({ label, muted, delay, onPress }: { label: string; muted: string; delay?: number; onPress: (fill: (then: () => void) => void) => void }) {
	const onPhone = useContext(OnPhone);
	const box = onPhone ? 26 : 20, size = onPhone ? 14 : 11;
	const filled = useRef(new Animated.Value(0)).current;
	const busy = useRef(false);
	const paint = (after = 0) => Animated.timing(filled, { toValue: 1, delay: after, duration: FILL_MS, easing: Easing.out(Easing.quad), useNativeDriver: true });
	useEffect(() => {
		if (delay === undefined) return;
		const run = paint(delay);
		run.start();
		return () => { run.stop(); filled.setValue(0); };
	}, [delay]);
	const fill = (then: () => void) => {
		if (busy.current || delay !== undefined) return;
		busy.current = true;
		paint().start();
		// A timer, not the end of the animation: the check must count even if the row goes away meanwhile.
		setTimeout(then, GONE_MS);
		// The row is gone by now. If it is still here, let the user tap again.
		setTimeout(() => { busy.current = false; filled.setValue(0); }, 2000);
	};
	return <Pressable testID="mira-seen" accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 9, bottom: 9, left: 5, right: 9 }} onPress={() => onPress(fill)}
		style={{ width: box, height: box, marginLeft: 2, alignItems: "center", justifyContent: "center" }}>
		{({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => {
			const color = pressed || hovered ? GREEN : muted;
			const layer = { position: "absolute" as const, inset: 0, borderRadius: box / 2, alignItems: "center" as const, justifyContent: "center" as const };
			return <>
				<View pointerEvents="none" style={[layer, { borderWidth: 1.25, borderColor: color, opacity: pressed || hovered ? 1 : 0.7 }]}><Icon name="Check" size={size} color={color} /></View>
				<Animated.View pointerEvents="none" style={[layer, { backgroundColor: GREEN, opacity: filled.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: filled.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}>
					<Icon name="Check" size={size} color="#ffffff" />
				</Animated.View>
			</>;
		}}
	</Pressable>;
}

// One small dot per chat. Green done, orange waiting on you, red error. Running keeps its spinner by the time.
function StatusDot({ activity, waiting }: { activity: Activity | null; waiting?: boolean }) {
	if (!activity || activity === "recent" || activity === "running" || !waiting && (activity === "permission" || activity === "question" || activity === "followup")) return null;
	return <View pointerEvents="none" testID={"mira-dot-" + activity} style={activity === "waiting" ? backgroundRing : { width: 7, height: 7, borderRadius: 4, backgroundColor: activityLabels[activity][1] }} />;
}

function SessionList({ sessions, activeKey, theme, onOpen, group, simple, card }: SessionListProps) {
	const render = (ref: AgentRef, index: number) => <SessionRow card={card} simple={simple} key={ref.key} reference={ref} last={index === sessions.length - 1}
		selected={ref.key === activeKey} theme={theme} onOpen={onOpen} />;
	return <View style={{ paddingBottom: simple ? 1 : 4 }}>
		{group ? <OrderedList group={group} theme={theme} items={sessions} render={render} /> : sessions.map(render)}
	</View>;
}

function SessionGroup({ label, icon, initiallyOpen, workspaceId, ...list }: SessionListProps & { workspaceId?: string; label: string; icon: string; initiallyOpen: boolean }) {
	const [expanded, setExpanded] = useState(initiallyOpen);
	const phone = useContext(OnPhone);
	useEffect(() => {
		if (workspaceId && list.sessions.some(ref => ref.key === list.activeKey)) setExpanded(true);
	}, [workspaceId, list.activeKey]);
	const { theme, sessions } = list;
	return <View>
		<View style={{flexDirection:"row", alignItems:"center", marginLeft:36, marginRight:8, borderTopWidth:1, borderTopColor:theme.colors.border}}>
			<Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={label + " " + sessions.length}
				testID={workspaceId ? "mira-workspace-agents" : undefined} onPress={() => setExpanded(!expanded)}
				style={{ flex:1, flexDirection:"row", alignItems:"center", gap:5, paddingLeft:6, minHeight: phone ? 44 : list.simple ? 24 : 30 }}>
				<Icon name={icon} color={theme.colors.foregroundMuted} size={14} />
				<Text numberOfLines={1} style={{flexShrink:1,fontSize:fs(theme).meta,color:theme.colors.foreground}}>{label} {sessions.length}</Text>
				<Icon name={expanded ? "ChevronDown" : "ChevronRight"} size={14} color={theme.colors.foregroundMuted} />
			</Pressable>
			{workspaceId && <ArchiveTabs workspaceId={workspaceId} sessions={sessions} activeKey={list.activeKey} theme={theme} phone={phone} />}
		</View>
		{expanded && <View style={{ marginLeft: 26 }}><SessionList {...list} card /></View>}
	</View>;
}

function ActivityFolder({ workspace, single, sent, ...list }: SessionListProps & { workspace: WorkspaceRef; single?: string; sent?: ReadonlyMap<string,string> }) {
	const { locale } = useLabels();
	const row = useWorkspace(workspace, (item) => {
		const title = item.title?.trim() || item.name;
		const meta = { icon: typeof item.metadata?.icon === "string" ? item.metadata.icon : null, brand: readList(item.metadata?.brand), category: readList(item.metadata?.category).filter(name => CATEGORIES[name]) };
		return JSON.stringify({ title, meta, names: item.metadata?.miraTitles });
	});
	if (!row) return null;
	const { title, meta, names } = JSON.parse(row) as { names?: unknown; title: string; meta: IconMeta };
	const folder: Folder = {title:sidebarTitle(title, locale, names), choice:pickIcon({ title, ...meta }), sent};
	// The only chat in a workspace carries the workspace's icon, as its row in the list below does.
	const alone: Folder = {...folder, only:{ reference:workspace, title, meta }};
	return <ShortNames.Provider value={names}>
		{list.sessions.map((ref,index) => <View key={ref.key}>
			{index > 0 && <ActivityDivider theme={list.theme} />}
			<SessionRow card folder={ref.key === single ? alone : folder} reference={ref} theme={list.theme} onOpen={list.onOpen}
				selected={ref.key === list.activeKey} simple={list.simple} last={index === list.sessions.length - 1} />
		</View>)}
	</ShortNames.Provider>;
}

function ActivityDivider({ theme }: {theme:Theme}) {
	return <View style={{height:1,marginLeft:34,marginRight:9,backgroundColor:theme.colors.border}} />;
}

// ---------- 행 ----------
// Only expanded rows need subscriptions to the host's tab layout.
function ExpandedSessions({ reference, sessions, delegatedTabs, activeSessions, simple, activeAgentKey, theme, onOpenAgent }: {
	reference: WorkspaceRef; sessions: readonly AgentRef[]; delegatedTabs: readonly AgentRef[]; activeSessions: ReadonlySet<string>;
	simple: boolean; activeAgentKey: string | null; theme: Theme; onOpenAgent: (ref: AgentRef) => void;
}) {
	const { t } = useLabels();
	const tabs = useWorkspaceLayout(reference.id, (layout) => layout.tabs
	.filter((tab) => tab.panelId === "paseo/agent").map((tab) => tab.params.agentId));
	const agents: AgentRef[] = [], history: AgentRef[] = [];
	const openTabs = new Set(tabs);
	const grouped = new Set(delegatedTabs.map(tab => tab.key));
	for (const ref of sessions) {
		if (grouped.has(ref.key)) continue;
		const current = ref.key === activeAgentKey || openTabs.has(ref.id) || activeSessions.has(ref.key);
		(current ? agents : history).push(ref);
	}
	return (
		<>
			{agents.length > 0 && <SessionList simple={simple} group={`tabs.${reference.key}`} sessions={agents} activeKey={activeAgentKey} theme={theme} onOpen={onOpenAgent} />}
			{delegatedTabs.length > 0 && <SessionGroup workspaceId={reference.id} initiallyOpen={false} simple={simple} group={`delegated.${reference.key}`} label={t("madeTabs")} icon="Bot" sessions={delegatedTabs} activeKey={activeAgentKey} theme={theme} onOpen={onOpenAgent} />}
			{history.length > 0 && <SessionGroup initiallyOpen={!agents.length && !delegatedTabs.length} simple={simple} group={`history.${reference.key}`} label={t("history")} icon="History" sessions={history} activeKey={activeAgentKey} theme={theme} onOpen={onOpenAgent} />}
		</>
	);
}

type WorkspaceRowProps = {
	delegatedTabs: readonly AgentRef[];
	pinMove?: PinMove;
	reference: WorkspaceRef;
	sessions: readonly AgentRef[]; activeSessions: ReadonlySet<string>; childCount: number;
	recent: boolean; days: number; now: number;
	simple: boolean;
	selected: boolean;
	activeAgentKey: string | null;
	expanded: boolean;
	theme: Theme;
	onOpen: (ref: WorkspaceRef) => void;
	onToggleHold: (key: string) => void;
	onOpenAgent: (ref: AgentRef) => void;
	single?: AgentRef;
	calm: boolean;
	newChat: (ref: WorkspaceRef, title: string) => void;
};

const WorkspaceRow = memo(function WorkspaceRow(props: WorkspaceRowProps) {
	return props.single
		? <SingleWorkspace {...props} single={props.single} />
		: <WorkspaceBody {...props} />;
});

function SingleWorkspace(props: WorkspaceRowProps & {single: AgentRef}) {
	const { t } = useLabels();
	const chat = useAgent(props.single, a => ({title:a.title?.trim(), at:a.lastActivityAt}));
	return <WorkspaceBody {...props} chatTitle={chat?.title || t("newChat")} chatAt={chat?.at} />;
}

function WorkspaceBody({
	reference, delegatedTabs, pinMove, single, chatTitle, chatAt, sessions, activeSessions, childCount,
	recent, days, now,
	simple,
	selected,
	activeAgentKey,
	expanded,
	theme,
	onOpen,
	onToggleHold, newChat, calm,
	onOpenAgent,
}: WorkspaceRowProps & {chatTitle?: string; chatAt?: string | null}) {
	const { t, locale } = useLabels();
	const ws = useWorkspace(reference, (item) =>
		JSON.stringify({
			title: item.title?.trim() || item.name,
			project: item.project,
			projectName: item.projectDisplayName,
			indicator: item.indicator,
			indicatorLabel: item.indicatorLabel,
			at: recency(item),
			icon: typeof item.metadata?.icon === "string" ? item.metadata.icon : null,
			names: item.metadata?.miraTitles,
			pinned: Boolean(item.pinnedAt),
			category: item.metadata?.category ?? null,
			brand: item.metadata?.brand ?? null,
		}),
	);
	const [hover, setHover] = useState(false);
	const menu = useRowMenu(!!pinMove);
	const [picking, setPicking] = useState(false);
	if (!ws) return null;
	const data = JSON.parse(ws) as {
		title: string; project: Snapshot["project"] | null; projectName: string; indicator: Snapshot["indicator"]; indicatorLabel: string | null;
		at: string; pinned: boolean; names?: unknown; icon: string | null; category: unknown; brand: unknown;
	};
	// Every notice in here is checked off in Mira, so its dot goes too.
	if (calm && data.indicator === "attention") { data.indicator = "done"; data.indicatorLabel = null; }
	const cats = readList(data.category).filter((name) => CATEGORIES[name]);
	const brands = readList(data.brand);
	const choice = pickIcon({ title: data.title, icon: data.icon, category: cats, brand: brands });
	const titleLine = Math.round(fs(theme).title * 1.35);
	const workspaceTitle = sidebarTitle(data.title, locale, data.names);
	const primary = single && chatTitle ? sidebarTitle(chatTitle, locale, data.names, single.id) : workspaceTitle;
	const subtitle = single && primary !== workspaceTitle ? workspaceTitle : null;
	const total = sessions.length;
	const foldable = total > 1 || delegatedTabs.length > 0;
	const open = expanded && foldable;
	const parentSelected = selected && !(open && sessions.some((ref) => ref.key === activeAgentKey));
	const muted = !recent && data.indicator === "done" && !childCount && !isRecent(chatAt ?? data.at, days, now);
	const rowBg = parentSelected ? theme.colors.surface2 : hover ? theme.colors.surface1 : "transparent";
	const target: RowTarget = {pinMove,workspace:reference,pinned:data.pinned,edit:()=>setPicking(true),newChat:()=>newChat(reference, workspaceTitle)};
	const ring = parentSelected ? theme.colors.surface2 : theme.colors.surface0;
	return (
		<View testID={`radar-row-${reference.hostId}:${reference.id}`}>
			<View style={{flexDirection:"row", alignItems:"stretch", overflow:"hidden", backgroundColor: menu.width ? rowBg : "transparent"}}>
			<RowTrack menu={menu}>
			{menu.width > 0 && <RowActions menu={menu} theme={theme} target={target} />}
			<Pressable
				accessibilityRole="button"
				accessibilityState={foldable && !single ? { expanded: open } : undefined}
				accessibilityLabel={[primary, subtitle, data.indicatorLabel].filter(Boolean).join(", ")}
				{...menu.props} onPress={() => menu.press(() => single ? onOpenAgent(single) : onOpen(reference))}
				onHoverIn={() => setHover(true)}
				onHoverOut={() => setHover(false)}
				style={({ pressed }) => ({ flex:1, minWidth:0, flexDirection: "row", alignItems: "center", paddingVertical: simple ? 5 : 7, paddingLeft: 7, paddingRight: 9, marginLeft: 7, marginRight: menu.width === menu.trayWidth ? 7 : 7 - menu.width, borderRadius: 7, backgroundColor: menu.width ? "transparent" : pressed ? theme.colors.surface2 : rowBg })}
			>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={`${displayTitle(data.title, locale)} · ${t("edit")}`}
					onPress={() => menu.press(() => setPicking(true))}
					hitSlop={6}
					style={{ width: ICON, height: ICON, marginRight: 7 }}
				>
					{/* Android cuts off anything outside a filtered view, so the status dot stays out of it. */}
					<View style={muted ? { filter: "grayscale(100%)" } : null}>
						{choice.kind === "none" && data.project ? (
							<ProjectIcon project={data.project} size={ICON} displayName={data.projectName} />
						) : (
							<IconTile choice={choice} size={ICON} theme={theme} />
						)}
					</View>
					<StatusMark indicator={data.indicator} ring={ring} />
				</Pressable>
				<View style={{ flex: 1, minWidth: 0 }}>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
						<Text numberOfLines={1} style={{ flex: 1, fontSize: fs(theme).title, lineHeight: titleLine, color: theme.colors.foreground }}>{primary}</Text>
						{childCount ? (
							<View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
								<Icon name="GitFork" size={12} color={BLUE} />
								<Text style={{ fontSize: fs(theme).meta, color: BLUE }}>{childCount}</Text>
							</View>
						) : null}
						<View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
							<Text numberOfLines={1} style={{ fontSize: fs(theme).meta, color: theme.colors.foregroundMuted }}>{ago(chatAt ?? data.at, t, locale)}</Text>
							{foldable ? (
								<Pressable accessibilityRole="button"
									accessibilityLabel={`${displayTitle(data.title, locale)} · ${t("session")} ${total} ${open ? t("collapse") : t("expand")}`}
									accessibilityState={{ expanded: open }}
									onPress={() => menu.press(() => onToggleHold(reference.key))}
									hitSlop={4}
									style={{ width: FOLD, height: 20, alignItems: "center", justifyContent: "center" }}>
									<Icon name={open ? "ChevronDown" : "ChevronRight"} size={16} color={theme.colors.accent} />
								</Pressable>
							) : <View style={{ width: FOLD }} />}
						</View>
					</View>
					{!simple && (subtitle ? <Text numberOfLines={1} style={{fontSize:fs(theme).meta,color:theme.colors.foregroundMuted}}>{subtitle}</Text> : <View style={{ filter: muted ? "grayscale(100%)" : "none" }}><BadgeLine cats={cats} brands={brands} iconChoice={choice} theme={theme} /></View>)}
				</View>
				{picking ? (
					<IconPicker
						reference={reference}
						title={data.title}
						initial={{ icon: data.icon, category: cats, brand: brands }}
						theme={theme}
						onClose={() => setPicking(false)}
					/>
				) : null}
			</Pressable>
			</RowTrack>
			{pinMove && !menu.width && <Pressable accessibilityRole="button" accessibilityLabel={t("movePin") + " · " + primary}
				onPress={() => menu.show("move")}
				style={({ pressed }) => ({ width: 40, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: pressed ? theme.colors.surface2 : "transparent" })}>
				<Icon name="Menu" size={18} color={theme.colors.foregroundMuted} />
			</Pressable>}
			</View>
			{menu.panel && <RowMenu title={menu.panel === "move" ? primary : data.title} theme={theme} panel={menu.panel} setPanel={menu.setPanel} target={target} />}
			{open && <ShortNames.Provider value={data.names}><ExpandedSessions reference={reference} delegatedTabs={delegatedTabs} sessions={sessions} activeSessions={activeSessions}
				simple={simple} activeAgentKey={activeAgentKey} theme={theme} onOpenAgent={onOpenAgent} /></ShortNames.Provider>}
		</View>
	);
}

function Section({ title, count, collapsed, onToggle, theme, mode, extra }: { extra?: React.ReactNode; mode?: { simple: boolean; toggle: () => void }; title: string; count: number; collapsed: boolean; onToggle: () => void; theme: Theme }) {
	const { t } = useLabels();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 2, paddingRight: 12 }}>
			<Pressable accessibilityRole="button" accessibilityState={{ expanded: !collapsed }}
				accessibilityLabel={`${title} ${collapsed ? t("expand") : t("collapse")}`} onPress={onToggle}
				style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5, paddingLeft: 13, minHeight: 32 }}>
				<Icon name={title === t("pinned") ? "Pin" : "Folders"} size={18} color={theme.colors.foregroundMuted} />
				<Text numberOfLines={1} style={{ flexShrink: 1, fontSize: fs(theme).meta + 1, fontWeight: "600", color: theme.colors.foreground }}>{title}</Text>
				<Text style={{ fontSize: fs(theme).meta, color: theme.colors.foregroundMuted }}>{count}</Text>
				<Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={16} color={theme.colors.accent} />
			</Pressable>
			{extra}
			{mode && <Pressable accessibilityRole="switch" accessibilityLabel={t("compactMode")} accessibilityState={{ checked: mode.simple }}
				onPress={mode.toggle} style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 28, paddingHorizontal: 4 }}>
				<Text style={{ fontSize: fs(theme).meta, color: mode.simple ? theme.colors.foreground : theme.colors.foregroundMuted }}>{t("compact")}</Text>
				<View style={{ width: 24, height: 14, borderRadius: 7, padding: 2, alignItems: mode.simple ? "flex-end" : "flex-start", backgroundColor: mode.simple ? theme.colors.foregroundMuted : theme.colors.surface2, borderWidth: 1, borderColor: theme.colors.foregroundMuted, justifyContent: "center" }}>
					<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: mode.simple ? theme.colors.surface0 : theme.colors.foregroundMuted }} />
				</View>
			</Pressable>}
		</View>
	);
}

// 접힘·펼쳐 두기 상태는 창을 다시 열어도 남도록 저장한다(웹·데스크톱).
function useStored<T>(key: string, initial: T): [T, (update: (old: T) => T) => void] {
	const [value, setValue] = useState<T>(() => {
		try {
			const raw = globalThis.localStorage?.getItem(key);
			return raw ? (JSON.parse(raw) as T) : initial;
		} catch {
			return initial;
		}
	});
	const update = useCallback((fn: (old: T) => T) =>
		setValue((old) => {
			const next = fn(old);
			try {
				globalThis.localStorage?.setItem(key, JSON.stringify(next));
			} catch {}
			return next;
		}), [key]);
	return [value, update];
}

const activityLabels = {
	permission: ["permission", "#e59a31", "ShieldAlert"],
	error: ["error", "#d77970", "CircleAlert"],
	running: ["running", BLUE, "LoaderCircle"],
	followup: ["followup", "#b28bef", "MessageCircle"],
	question: ["question", "#e59a31", "MessageCircleQuestion"],
	waiting: ["waiting", BACKGROUND, "CircleDashed"],
	finished: ["finished", GREEN, "CircleCheck"],
	recent: ["recentChats", "#8195bc", "History"],
} as const;
type Activity = keyof typeof activityLabels;

function useActivity(kind: Activity, visible: Set<string>, asking: Requests, keep: string | null = null) {
	const live = useAgents({
		groupBy: (agent) => agent.workspace.key,
		where: (agent) => visible.has(agent.workspace.key) && activityOf(agent, asking.get(agent.id)) === kind,
		orderBy: agentRecent,
	});
	const previous = useRef<typeof live>([]);
	const next = keepViewed(previous.current, live, keep);
	const old = new Map(previous.current.map(group => [group.key, group.items]));
	const folders = stableRows(previous.current, next).map(group => ({
		...group, items: stableRows(old.get(group.key) ?? [], group.items),
	}));
	useLayoutEffect(() => { previous.current = folders; }, [folders]);
	return { folders, count: folders.reduce((total, folder) => total + folder.items.length, 0) };
}

export function BrandSidebar({ layout, theme, active, navigation, controller }: PluginSidebarViewProps & { controller: PluginClientContext["sidebarView"] }) {
	const { t } = useLabels();
	const [simple, setSimple] = useStored("icon-sidebar.simple", false);
	const days = useRecentDays();
	const mode = { simple, toggle: () => setSimple((v) => !v) };
	const toast = useToast();
	const retitle = useRpc(retitleChat);
	const retitleAll = useRpc(retitleWorkspace);
	const singleChats = useRef<ReadonlyMap<string, AgentRef>>(new Map());
	useEffect(() => {
		if (typeof document === "undefined" || typeof window === "undefined" || typeof window.addEventListener !== "function" || typeof window.removeEventListener !== "function") return;
		const announce = (job: Promise<{ title: string }>) => void job
			.then(result => toast.show(t("retitled", result)))
			.catch(error => toast.error(suggestionError(t, error instanceof Error ? error.message : String(error))));
		const rename = (agentId: string) => announce(retitle({ agentId }));
		const menu = (event: MouseEvent) => {
			const target = event.target as Element;
			if (target.closest?.('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]')) return;
			const session = target.closest?.('[data-testid^="radar-session-"]')?.getAttribute("data-testid");
			if (session) {
				event.preventDefault();
				event.stopImmediatePropagation();
				const [hostId, id] = JSON.parse(decodeURIComponent(session.slice("radar-session-".length))) as [string, string];
				const ref: AgentRef = { kind: "agent", hostId, id, key: JSON.stringify([hostId, id]) };
				void agentTabMenu(ref, event.clientX, event.clientY, navigation.openAgent, t, () => rename(id)).catch((error) => toast.error(String(error)));
				return;
			}
			const row = target.closest?.('[data-testid^="radar-row-"]');
			const key = row?.getAttribute("data-testid")?.slice("radar-row-".length);
			if (!key) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			const single = singleChats.current.get(key);
			void workspaceMenu(controller, key, event.clientX, event.clientY, theme.colors.foreground, fs(theme).meta + 1, theme.colors.surface0, theme.colors.accent, t, () => single ? rename(single.id) : announce(retitleAll({ workspaceId: key.slice(key.lastIndexOf(":") + 1) }))).catch((error) => toast.error(String(error)));
		};
		window.addEventListener("contextmenu", menu, true);
		return () => window.removeEventListener("contextmenu", menu, true);
	}, [controller, toast, theme, navigation.openAgent, t, retitle, retitleAll]);
	usePluginHeader(theme.colors.foreground, fs(theme).meta + 1, theme.colors.accent);
	// On a phone the drawer closes when a chat opens, so a completed row can leave at once.
	const onPhone = layout?.compact || layout?.platform === "ios" || layout?.platform === "android";
	const data = useSidebarData(days, onPhone ? null : active.agent?.key ?? null);
	singleChats.current = data.singles;
	return <OnPhone.Provider value={Boolean(onPhone)}><Questions.Provider value={data.asking}><SidebarContent {...{ layout, theme, active, navigation, data, mode, days }} /></Questions.Provider></OnPhone.Provider>;
}

/** Checking off a completed chat. The row goes at once, and the host remembers it for all devices. */
function useCheck(viewing: string | null, notices: ReadonlyMap<string, string>) {
	const { t } = useLabels();
	const toast = useToast();
	const marks = useRpc(seenMarks);
	const settings = useSettings(seenSettings);
	const latest = useRef(settings);
	latest.current = settings;
	const line = useRef<Promise<unknown>>(Promise.resolve());
	const onTheWay = useRef(new Map<string, string>());
	const [hidden, setGone] = useState<ReadonlyMap<string, string>>(new Map());
	const gone = useMemo(() => new Set([...hidden].filter(([id, at]) => notices.get(id) === at).map(([id]) => id)), [hidden, notices]);
	// Paseo clears the notice of the chat on screen itself. Mira only keeps its row, so let that row go.
	const [leftKey, setLeft] = useState<string | null>(null);
	useEffect(() => { setLeft(null); }, [viewing]);
	const check = useCallback((refs: readonly AgentRef[], followup = false) => {
		// The callback closes over the notice timestamps from the tap, including during a sweep.
		const checks = refs.flatMap(({ id }) => {
			const at = notices.get(id);
			return at && at.startsWith("ask:") === followup ? [[id, at] as const] : [];
		});
		if (refs.some(ref => ref.key === viewing)) setLeft(viewing);
		if (!checks.length) return;
		const drop = () => {
			for (const [id, at] of checks) if (onTheWay.current.get(id) === at) onTheWay.current.delete(id);
			setGone(old => {
				const next = new Map(old);
				for (const [id, at] of checks) if (next.get(id) === at) next.delete(id);
				return next;
			});
		};
		setGone(old => new Map([...old, ...checks]));
		for (const [id, at] of checks) onTheWay.current.set(id, at);
		line.current = line.current.then(async () => {
			for (let left = 4; ; left--) {
				const now = latest.current;
				try {
					if (now.status !== "ready") throw new Error("settings");
					const pending = Array.from(onTheWay.current, ([id, at]) => ({ id, at }));
					if (!pending.length) return;
					const { chats } = await marks({ checks: pending });
					if (!await now.save({ chats }, now.revision)) throw new Error("conflict");
					break;
				} catch (error) {
					// Another device saved first, or the new revision is not here yet.
					if (!left) throw error;
					await new Promise(done => setTimeout(done, 250));
				}
			}
			setTimeout(drop, 1500);
		}).catch(() => { drop(); setLeft(null); toast.error(t("actionFailed")); });
	}, [marks, toast, t, viewing, notices]);
	// Rows on screen go one after another. The host hears about them at the end, or its answer would clear the list at once.
	const [sweep, setSweep] = useState<ReadonlyMap<string, number> | null>(null);
	const sweeping = useRef(false);
	const checkAll = useCallback((shown: readonly AgentRef[]) => {
		if (sweeping.current) return;
		sweeping.current = true;
		const step = Math.min(110, 900 / Math.max(1, shown.length));
		setSweep(new Map(shown.map((ref, index) => [ref.key, index * step])));
		shown.forEach((ref, index) => setTimeout(() => {
			const at = notices.get(ref.id);
			if (at && !at.startsWith("ask:")) setGone(old => new Map(old).set(ref.id, at));
			if (ref.key === viewing) setLeft(viewing);
		}, index * step + GONE_MS));
		setTimeout(() => { sweeping.current = false; setSweep(null); check(shown); }, Math.max(0, shown.length - 1) * step + GONE_MS + 20);
	}, [check, viewing, notices]);
	return { gone, left: leftKey !== null && leftKey === viewing, check, checkAll, sweep };
}

function useSidebarData(days: number, viewing: string | null) {
	const [{pending, helping, waiting, seen, notices, sent}, setActivity] = useState<{pending:Requests; helping:readonly string[]; waiting:readonly string[]; seen:readonly string[]; notices:ReadonlyMap<string,string>; sent:ReadonlyMap<string,string>}>({
		pending:noRequests, helping:[], waiting:[], seen:[], notices:new Map(), sent:new Map(),
	});
	const subscription = useSubscription(questions, {}, items => setActivity({
		pending:new Map(items.pending.map(item => [item.id, item.kind])),
		helping:items.helping,
		waiting:items.waiting ?? [],
		seen:items.seen,
		notices:new Map(items.notices.map(({id,at}) => [id,at])),
		sent:new Map(items.sent.map(item => [item.id, item.at])),
	}));
	// Paseo counts helpers in the workspace status, so a quiet workspace has none left.
	const quiet = useWorkspaces({ where: item => item.indicator === "done" || item.indicator === "attention" });
	const helpers = useAgents({ where: agent => helping.includes(agent.id) && !quiet.some(item => item.key === agent.workspace.key) });
	const { gone, left, check, checkAll, sweep } = useCheck(viewing, notices);
	const known = subscription.status === "live";
	const asking: Requests = useMemo(() => {
		if (!known) return noRequests;
		const result = new Map(pending);
		for (const [id, at] of notices) if (at.startsWith("ask:")) result.set(id, "followup");
		for (const id of [...seen, ...gone]) result.set(id, "seen");
		for (const ref of helpers) result.set(ref.id, "helpers");
		for (const id of waiting) result.set(id, "helpers");
		for (const [id, kind] of pending) result.set(id, kind);
		return result;
	}, [known, helpers, waiting, seen, gone, pending, notices]);
	const now = useNow(30_000);
	const pinned = useWorkspaces({ where: (item) => !item.background && Boolean(item.pinnedAt), orderBy: byRecent });
	const rest = useWorkspaces({ where: (item) => !item.background && !item.pinnedAt && !item.archivingAt, orderBy: byRecent });
	const workspaceByKey = new Map([...pinned, ...rest].map((ref) => [ref.key, ref]));
	const visible = new Set(workspaceByKey.keys());
	// Group once per sidebar. Rows only partition their own sessions when expanded.
	const sessionGroups = useAgents({
		where: (agent) => visible.has(agent.workspace.key) && !agent.background && (!agent.parentAgentId || delegated(agent)),
		orderBy: agentRecent,
		groupBy: (agent) => agent.workspace.key,
	});
	const delegatedGroups = useAgents({
		where: agent => known && visible.has(agent.workspace.key) && delegated(agent) && !sent.has(agent.id),
		groupBy: agent => agent.workspace.key, orderBy: agentRecent,
	});
	const delegatedByKey = new Map(delegatedGroups.map(group => [group.key, group.items]));
	const sessionsByKey = new Map(sessionGroups.map(group => [group.key, group.items]));
	const activeRefs = useAgents({ where: (agent) => activityOf(agent, asking.get(agent.id)) !== null });
	const activeSessions = useMemo(() => new Set(activeRefs.map(ref => ref.key)), [activeRefs]);
	const childGroups = useWorkspaces({
		where: (item) => !!item.parentWorkspace && (item.indicator === "running" || item.indicator === "waiting"),
		groupBy: (item) => item.parentWorkspace!.key,
	});
	const childCounts = new Map(childGroups.map(group => [group.key, group.items.length]));
	const recentGroups = useAgents({
		groupBy: (agent) => agent.workspace.key,
		where: (agent) => !agent.background && !agent.parentAgentId && agent.status !== "closed"
			&& (activityOf(agent, asking.get(agent.id)) !== null || isRecent(agent.lastActivityAt, days, now)),
	});
	const colored = new Set(recentGroups.map((group) => group.key));
	const openChats = useAgents({
		where: agent => visible.has(agent.workspace.key) && !agent.background && !agent.parentAgentId && agent.status !== "closed",
	});
	const [recentLimit, setRecentLimit] = useState(RECENT_PAGE);
	// A row answered in the list stays for a moment, so the user sees that it worked.
	const [handled, setHandled] = useState<Handled | null>(null);
	useEffect(() => {
		if (!handled) return;
		const id = setTimeout(() => setHandled(null), 2500);
		return () => clearTimeout(id);
	}, [handled]);
	const [held, setHeld] = useState<Pick<Handled, "key" | "kind"> | null>(null);
	const lingering = (kind: Handled["kind"]) => [held, handled].find(row => row?.kind === kind)?.key ?? null;
	const singles = useMemo(() => singleOpenChats(sessionGroups, openChats), [sessionGroups, openChats]);
	const followup = useActivity("followup", visible, asking);
	const viewingRequest = followup.folders.some(folder => folder.items.some(ref => ref.key === viewing));
	const finished = useActivity("finished", visible, asking, viewingRequest ? null : lingering("finished") ?? (left ? null : viewing));
	const { own, made } = useMemo(() => splitMade(finished.folders, id => !known || sent.has(id)), [finished.folders, known, sent]);
	const madeCount = made.reduce((total, group) => total + group.items.length, 0);
	const checked = useAgents({ where: agent => agent.requiresAttention && asking.get(agent.id) === "seen", groupBy: agent => agent.workspace.key });
	const loud = useAgents({ where: agent => agent.requiresAttention && !agent.background && asking.get(agent.id) !== "seen", groupBy: agent => agent.workspace.key });
	const calm = new Set(checked.map(group => group.key));
	for (const group of loud) calm.delete(group.key);
	const groups = {
		permission: useActivity("permission", visible, asking, lingering("permission")),
		question: useActivity("question", visible, asking, lingering("question")),
		followup,
		error: useActivity("error", visible, asking),
		running: useActivity("running", visible, asking),
		waiting: useActivity("waiting", visible, asking),
		finished: { folders: own, count: finished.count - madeCount },
		recent: useMemo(() => recentByMessage(sessionGroups, sent, recentLimit), [sessionGroups, sent, recentLimit]),
	};
	return { known, made, madeCount, check, checkAll, sweep, calm, handled, setHandled, hold: setHeld, setRecentLimit, singles, asking, sent, pinned, rest, workspaceByKey, sessionsByKey, delegatedByKey, activeSessions, childCounts, colored, groups, now };
}

const noSessions: readonly AgentRef[] = [];
const noActivity: ReadonlySet<string> = new Set();

// Stable row handlers with the latest committed navigation and expansion state.
function useRowAction<T,>(action: (value: T) => void) {
	const latest = useRef(action);
	useLayoutEffect(() => { latest.current = action; }, [action]);
	return useCallback((value: T) => latest.current(value), []);
}

// Native drawers can unmount between visits and have no localStorage.
let selectedActivity: Activity | null = null;

function NewChatPicker({workspace, title, theme, close, onOpen}: {
	workspace: WorkspaceRef; title: string; theme: Theme; close: () => void; onOpen: (agent: AgentRef) => void;
}) {
	const { t } = useLabels();
	const paseo = usePaseo();
	const load = useRpc(listChatModels);
	const [models, setModels] = useState<{provider:string; model:string; label:string}[] | null>(null);
	const [filter, setFilter] = useState("");
	const [attempt, setAttempt] = useState(0);
	const [loadFailed, setLoadFailed] = useState(false);
	const [query, setQuery] = useState("");
	const [error, setError] = useState(false);
	const [busy, setBusy] = useState(false);
	const lock = useRef(false);
	const c = theme.colors;
	useEffect(() => {
		let live = true;
		setLoadFailed(false);
		void load({}).then(result => { if (live) setModels(result); },
			() => { if (live) setLoadFailed(true); });
		return () => { live = false; };
	}, [load, attempt]);
	const create = async (provider: string, model: string) => {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		setError(false);
		try {
			const { id } = await paseo.workspaces.ref(workspace).agents.create({config:{provider:provider + "/" + model}});
			const { hostId } = workspace;
			close();
			onOpen({kind:"agent", hostId, id, key:JSON.stringify([hostId,id])});
		} catch {
			setError(true);
			setBusy(false);
			lock.current = false;
		}
	};
	const providers = useMemo(() => new Map(models?.map(m => [m.provider, m.label.split(" · ")[0]] as const)), [models]);
	const choices = useMemo(() => chatChoices(models ?? [], filter, query), [models, filter, query]);
	return <Modal open title={t("newChat")} onOpenChange={open => { if (!open && !lock.current) close(); }}>
		<Modal.Content scrollable={false} contentContainerStyle={{paddingHorizontal:16,paddingVertical:10,gap:8}}>
			<Text numberOfLines={1} style={{color:c.foregroundMuted,fontSize:13}}>{title}</Text>
			{busy ? <Text style={{color:c.foregroundMuted}}>{t("creatingChat")}</Text> : loadFailed ?
				<Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:44,justifyContent:"center"}}>
					<Text style={{color:c.foreground}}>{t("modelsError")} · {t("retry")}</Text>
				</Pressable> : !models?.length ?
				<Text style={{color:c.foregroundMuted}}>{t(models ? "noModel" : "models")}</Text> : <>
				<View style={{flexDirection:"row",alignItems:"center",borderRadius:10,backgroundColor:c.surface2,paddingLeft:12}}>
					<Icon name="Search" size={16} color={c.foregroundMuted} />
					<TextInput value={query} onChangeText={setQuery} placeholder={t("searchModels")} accessibilityLabel={t("searchModels")}
						autoCorrect={false} autoCapitalize="none" placeholderTextColor={c.foregroundMuted}
						style={{flex:1,minWidth:0,minHeight:42,paddingHorizontal:9,color:c.foreground,fontSize:15}} />
					{!!query && <Pressable accessibilityRole="button" accessibilityLabel={t("clear")} onPress={()=>setQuery("")}
						style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}>
						<Icon name="X" size={16} color={c.foregroundMuted} />
					</Pressable>}
				</View>
				<View style={{flexDirection:"row",flexWrap:"wrap",gap:4}}>
					{[["",t("all")], ...providers.entries()].map(([id,label]) => {
						const on = filter === id;
						const ink = on ? c.accentForeground : c.foregroundMuted;
						return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:on}}
							onPress={()=>{setFilter(id);setQuery("");setError(false);}}
							style={{flexGrow:1,minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center",borderRadius:10,backgroundColor:on ? c.accent : c.surface1}}>
							{id ? <ProviderIcon provider={id} hostId={workspace.hostId} size={20} color={ink} /> :
								<Text style={{fontSize:12,fontWeight:"600",color:ink}}>{label}</Text>}
						</Pressable>;
					})}
				</View>
				{error && <Text style={{color:c.statusDanger ?? c.foreground}}>{t("actionFailed")}</Text>}
				{choices.length ? <ScrollView key={filter} style={{maxHeight:280,flexShrink:1,flexGrow:0}} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
					{choices.map(m => <Pressable key={m.provider + "/" + m.model} accessibilityRole="button" accessibilityLabel={m.label}
						onPress={() => void create(m.provider,m.model)}
						style={({pressed})=>({minHeight:46,flexDirection:"row",alignItems:"center",gap:10,paddingHorizontal:8,borderRadius:8,backgroundColor:pressed ? c.surface2 : "transparent"})}>
						<ProviderIcon provider={m.provider} hostId={workspace.hostId} size={18} color={c.foregroundMuted} />
						<Text numberOfLines={2} style={{flex:1,fontSize:15,color:c.foreground}}>{m.label.replace(/^.*? · /, "")}</Text>
						<Text numberOfLines={1} style={{maxWidth:"40%",fontSize:12,color:c.foregroundMuted}}>{providers.get(m.provider)}</Text>
					</Pressable>)}
				</ScrollView> : <Text style={{color:c.foregroundMuted}}>{t("noMatchingModels")}</Text>}
			</>}
		</Modal.Content>
	</Modal>;
}

function SidebarContent({ layout, theme, active, navigation, data, mode, days }:
	Pick<PluginSidebarViewProps, "layout" | "theme" | "active" | "navigation"> & {
		data: ReturnType<typeof useSidebarData>; mode: { simple: boolean; toggle: () => void }; days: number;
	}) {
	const { t } = useLabels();
	const { simple } = mode;
	const { pinned, rest, workspaceByKey, sessionsByKey, activeSessions, childCounts, colored, groups, now } = data;
	// A tab that comes or goes can add a row and push the field away. Keep the same tabs while you type.
	const [typing, setTyping] = useState(false);
	const live = (Object.keys(groups) as Activity[]).filter((kind) => groups[kind].count || kind === "finished" && data.madeCount);
	const shown = useRef(live);
	const kinds = typing ? shown.current : live;
	useLayoutEffect(() => { shown.current = kinds; });
	// Keep the user's choice through navigation and temporary gaps in the feed.
	const [selection, setSelection] = useStored<Activity | null>("icon-sidebar.activity", selectedActivity);
	const focus = selection && (groups[selection]?.count || selection === "finished" && data.madeCount) ? selection : null;
	const [openRow, setOpenRow] = useState<string | null>(null);
	const [madeOpen, setMadeOpen] = useState(!layout?.compact && layout?.platform !== "ios" && layout?.platform !== "android");
	function toggleActivity(kind: Activity) {
		const next = selection === kind ? null : kind;
		if (selection === "recent") data.setRecentLimit(RECENT_PAGE);
		selectedActivity = next;
		setOpenRow(null);
		setSelection(() => next);
	}
	const [closed, setClosed] = useStored<Record<string, boolean>>("icon-sidebar.closed", {});
	const [held, setHeld] = useStored<string[]>("icon-sidebar.held", []);
	// 행을 누르면 그 워크스페이스만 펼친다(다른 행을 누르면 접힘). 화살표로 펼친 것은 계속 남는다.
	const [auto, setAuto] = useState<string | null>(null);
	const activeKey = active.workspace?.key ?? null;
	const activeAgentKey = active.agent?.key ?? null;
	useEffect(() => {
		if (activeKey) setAuto(activeKey);
	}, [activeKey]);
	const [draft, setDraft] = useState<{ref:WorkspaceRef; title:string} | null>(null);
	const newChat = useCallback((ref:WorkspaceRef, title:string) => setDraft({ref,title}), []);
	const open = useRowAction((ref: WorkspaceRef) => {
		const sessions = sessionsByKey.get(ref.key) ?? noSessions;
		if (sessions.length > 1 || data.delegatedByKey.has(ref.key)) {
			if (held.includes(ref.key)) {
				setHeld(list => list.filter(key => key !== ref.key));
				setAuto(null);
			} else {
				setAuto(cur => cur === ref.key ? null : ref.key);
			}
			return;
		}
		setAuto(null);
		if (sessions.length === 1) navigation.openAgent(sessions[0]);
		else navigation.openWorkspace(ref);
	});
	const openAgent = useRowAction((ref: AgentRef) => navigation.openAgent(ref));
	const toggleHold = useRowAction((key: string) => {
		const isHeld = held.includes(key);
		setHeld((list) => (isHeld || auto === key ? list.filter((k) => k !== key) : [...list, key]));
		if (auto === key) setAuto(null);
	});
	const expandedKeys = new Set(held);
	if (auto) expandedKeys.add(auto);
	const pins = usePinOrder(pinned);
	const list = (refs: readonly WorkspaceRef[], group: string) =>
		<OrderedList group={group} theme={theme} items={refs} fixed={group === "pinned"} onOrder={group === "pinned" ? pins.save : undefined} render={(reference, index) => (
			<WorkspaceRow
				pinMove={phone && group === "pinned" && pins.ready && refs.length > 1
					? { index, last: refs.length - 1, shift: to => pins.save(move(refs, index, to)) } : undefined}
				key={reference.key}
				reference={reference}
				single={data.delegatedByKey.has(reference.key) ? undefined : data.singles.get(reference.key)}
				newChat={newChat} calm={data.calm.has(reference.key)}
				sessions={sessionsByKey.get(reference.key) ?? noSessions}
				delegatedTabs={data.delegatedByKey.get(reference.key) ?? noSessions}
				activeSessions={expandedKeys.has(reference.key) ? activeSessions : noActivity}
				childCount={childCounts.get(reference.key) ?? 0}
				recent={colored.has(reference.key)} days={days} now={now}
				simple={simple}
				selected={reference.key === activeKey}
				activeAgentKey={expandedKeys.has(reference.key) ? activeAgentKey : null}
				expanded={expandedKeys.has(reference.key)}
				theme={theme}
				onOpen={open}
				onToggleHold={toggleHold}
				onOpenAgent={openAgent}
			/>
		)} />;
	// A phone drawer has a floating toolbar and little space below Paseo's header.
	// Keep all of Mira in one vertical scroller so a swipe can start on any row.
	const tray = useRef<(() => void) | null>(null);
	const nativePhone = layout?.platform === "ios" || layout?.platform === "android";
	const phone = layout?.compact || nativePhone;
	const ActivityBody = phone ? View : ScrollView;
	// The drawer does not move for the keyboard. While typing, leave room to scroll the field up.
	const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
	const scrolled = useRef(0);
	const frame = useRef<View>(null);
	// Never move the field past the top of the list. A long header leaves only a little room above the keyboard.
	const lifted = useRef<{ from: number; to: number } | null>(null);
	const onCovered = useCallback((by: number, top: number) => frame.current?.measureInWindow((_x, start) => {
		const move = Math.min(by, top - start - 4);
		if (move <= 0) return;
		const to = scrolled.current + move;
		lifted.current = { from: lifted.current?.from ?? scrolled.current, to };
		scroller.current?.scrollTo({ y: to, animated: true });
	}), []);
	// Go back down when the typing ends. Otherwise the answers above the box stay out of view.
	const onTyping = useCallback((now: boolean) => {
		setTyping(now);
		const was = lifted.current;
		if (now || !was) return;
		lifted.current = null;
		// Leave the list alone if the user scrolled it meanwhile.
		if (Math.abs(scrolled.current - was.to) < 12) scroller.current?.scrollTo({ y: was.from, animated: true });
	}, []);
	const inline = useMemo(() => isInline(focus) ? {
		kind: focus, open: openRow, toggle: setOpenRow, handled: data.handled,
		// A long form leaves the list scrolled down. Go back up to the next row.
		finish: (done: Handled) => { setOpenRow(null); data.setHandled(done); if (phone) scroller.current?.scrollTo({ y: 0, animated: true }); }, hold: data.hold, check: data.check, sweep: data.sweep,
		onTyping: nativePhone ? onTyping : undefined, onCovered: nativePhone ? onCovered : undefined,
	} : null, [focus, openRow, data.handled, data.setHandled, data.hold, data.check, data.sweep, phone, nativePhone, onCovered, onTyping]);
	const c = theme.colors;
	// Keep the short A-style strip, then balance rows without an orphan chip.
	const rows: Activity[][] = [];
	for (let i = 0; i < kinds.length;) {
		const left = kinds.length - i;
		const pair = i === 0 && left >= 4 && kinds[0] === "permission" && kinds[1] === "question";
		const size = !pair && (left === 3 || left === 6) ? 3 : 2;
		rows.push(kinds.slice(i, i + size));
		i += size;
	}
	const grid = kinds.length > 2;
	const folderRows = (folders: readonly { key: string; items: readonly AgentRef[] }[]) => folders.map(({ key, items }, index) => {
		const workspace = workspaceByKey.get(key);
		return workspace && <View key={items[0]?.key ?? key}>
			{index > 0 && <ActivityDivider theme={theme} />}
			<ActivityFolder simple={simple} sent={focus === "recent" ? data.sent : undefined} workspace={workspace} single={data.singles.get(key)?.key} sessions={items}
				activeKey={activeAgentKey} theme={theme} onOpen={openAgent} />
		</View>;
	});
	// Each section keeps its own header in view while the rows underneath scroll.
	const completedSection = (agentTabs: boolean) => {
		const folders = agentTabs ? data.made : groups.finished.folders;
		const count = agentTabs ? data.madeCount : groups.finished.count;
		if (!count) return null;
		const label = t(agentTabs ? "madeTabs" : "myChats");
		const disabled = !data.known || !!data.sweep;
		const heading = <Text numberOfLines={1} style={{ flexShrink: 1, color: c.foreground, fontSize: fs(theme).meta + 1, fontWeight: "600" }}>{label} {count}</Text>;
		return <View testID={agentTabs ? "mira-made-group" : "mira-own-group"}
			style={{ flexShrink: phone ? 0 : 1, minHeight: phone ? 0 : agentTabs && !madeOpen ? 35 : 82, borderTopWidth: agentTabs && groups.finished.count ? 1 : 0, borderTopColor: c.border }}>
			<View style={{ flexDirection: "row", alignItems: "center", flexShrink: 0, paddingLeft: 12, paddingRight: 4, minHeight: phone ? 44 : 34 }}>
				{agentTabs ? <Pressable testID="mira-made-tabs" accessibilityRole="button" accessibilityState={{expanded:madeOpen}}
					accessibilityLabel={label + " " + count} onPress={() => setMadeOpen(value => !value)}
					style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "stretch" }}>
					{heading}
					<Icon name={madeOpen ? "ChevronDown" : "ChevronRight"} size={14} color={c.foregroundMuted} />
				</Pressable> : <View style={{ flex: 1 }}>{heading}</View>}
				<Pressable testID={agentTabs ? "mira-seen-made" : "mira-seen-all"} accessibilityRole="button"
					accessibilityLabel={label + " · " + t("seenAll") + " " + count} accessibilityState={{ disabled }} disabled={disabled}
					onPress={() => data.checkAll(folders.flatMap(group => group.items))}
					style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, maxWidth: "55%",
						minHeight: phone ? 44 : 30, borderRadius: 7, backgroundColor: pressed ? c.surface2 : "transparent", opacity: disabled ? 0.5 : 1 })}>
					<Icon name="CheckCheck" size={14} color={c.foregroundMuted} />
					<Text style={{ flexShrink: 1, fontSize: fs(theme).meta, color: c.foreground }}>{t("seenAll")}</Text>
				</Pressable>
			</View>
			{(!agentTabs || madeOpen) && <ActivityBody style={{ flexGrow: 0, flexShrink: phone ? 0 : 1 }}>
				<View style={{ paddingHorizontal: 3, paddingBottom: 4 }}>{folderRows(folders)}</View>
			</ActivityBody>}
		</View>;
	};
	const activity = kinds.length > 0 && (
		<View testID="mira-activity" style={{marginHorizontal:phone ? 14 : 10,marginTop:4,marginBottom:phone ? 4 : 0,flexShrink:phone ? 0 : 1,maxHeight:phone ? undefined : "42%", minHeight: !phone && focus === "finished" ? rows.length * 34 + 4 + (groups.finished.count ? 82 : 0) + (data.madeCount ? madeOpen ? 82 : 35 : 0) : undefined}}>
			{/* Rebuild the row when its membership changes. Use equal slots with
			    internal gutters so native text measurement cannot shrink one tab. */}
			{rows.map(row => <View key={row.join(":")} style={{flexDirection:"row",gap:6}}>
				{row.map(kind => {
					const [key,color,icon] = activityLabels[kind];
					const label = t(key);
					const selected = focus === kind;
					const tight = row.length === 3;
					const urgent = kind === "followup" || kind === "question" || kind === "permission";
					return <Pressable key={kind} accessibilityRole="button"
						accessibilityLabel={`${label} · ${groups[kind].count ? `${t("session")} ${groups[kind].count}` : `${t("madeTabs")} ${data.madeCount}`}`}
						accessibilityState={{expanded:selected}} onPress={() => toggleActivity(kind)}
						style={{flex:1,minWidth:0,justifyContent:"center",paddingVertical:phone ? 4 : 2}}>
						{({pressed}) => <View style={{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:4,minHeight:phone ? 36 : 30,
							paddingHorizontal:tight ? 4 : 6,borderRadius:10,backgroundColor:pressed || selected ? c.surface2 : c.surface1,overflow:"hidden"}}>
							{selected && <View pointerEvents="none" style={{position:"absolute",inset:0,backgroundColor:c.accent,opacity:0.15}} />}
							<Icon name={icon} size={grid ? 14 : 16} color={color} />
							<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.9} style={{flexShrink:1,fontSize:fs(theme).meta + (grid ? 0 : 1),fontWeight:urgent || selected ? "600" : "500",
								color:selected || urgent ? c.foreground : c.foregroundMuted}}>{label}</Text>
							{/* Agent tabs do not count, so the number never goes up when you check a chat off. */}
							{groups[kind].count > 0 && <Text style={{fontSize:fs(theme).meta + (grid ? 0 : 1),fontVariant:["tabular-nums"],color:selected ? c.foreground : c.foregroundMuted}}>{groups[kind].count}</Text>}
							{!grid && <Icon name={selected ? "ChevronDown" : "ChevronRight"} size={16} color={selected ? c.foreground : c.foregroundMuted} />}
						</View>}
					</Pressable>;
				})}
			</View>)}
			{focus && <View testID="radar-activity-card" style={{flexShrink:phone ? 0 : 1,backgroundColor:c.surface1,borderRadius:10,marginTop:4,overflow:"hidden"}}>
				{focus === "finished" ? <Inline.Provider value={inline}>
					{completedSection(false)}
					{completedSection(true)}
				</Inline.Provider> : <ActivityBody key={focus} style={{ flexGrow: 0 }}>
					<View style={{ paddingVertical: 3, paddingHorizontal: 3 }}>
						{focus === "followup" && <Text style={{ paddingHorizontal: 9, paddingVertical: 4, color: c.foregroundMuted, fontSize: fs(theme).meta }}>{t("followupHint")}</Text>}
						{focus === "waiting" && <Text style={{ paddingHorizontal: 9, paddingVertical: 4, color: theme.colors.foregroundMuted, fontSize: fs(theme).meta }}>{t("backgroundHint")}</Text>}
						<Inline.Provider value={inline}>
							{folderRows(groups[focus].folders)}
						</Inline.Provider>
						{focus === "recent" && (groups.recent.hasMore || groups.recent.count > RECENT_PAGE) && <>
							<ActivityDivider theme={theme} />
							<View style={{flexDirection:"row"}}>
								{(["collapse", "showMore"] as const).map(action => {
									const more = action === "showMore";
									if (more ? !groups.recent.hasMore : groups.recent.count <= RECENT_PAGE) return null;
									const color = more ? c.foreground : c.foregroundMuted;
									return <Pressable key={action} accessibilityRole="button" accessibilityLabel={t(action)}
										onPress={() => data.setRecentLimit(limit => more ? limit + RECENT_PAGE : RECENT_PAGE)}
										style={({pressed}) => ({flex:1, minHeight:phone ? 44 : 32, flexDirection:"row", gap:5,
											alignItems:"center", justifyContent:"center", borderRadius:9, backgroundColor:pressed ? c.surface2 : "transparent"})}>
										<Text style={{color,fontSize:fs(theme).meta+1,fontWeight:"500"}}>{t(action)}</Text>
										<Icon name={more ? "ChevronDown" : "ChevronUp"} size={15} color={more ? c.accent : color} />
									</Pressable>;
								})}
							</View>
						</>}
					</View>
				</ActivityBody>}
			</View>}
		</View>
	);
	// Match the gray workspace icon, including the last activity of a single visible chat.
	const oldSingles = new Set(useAgents({ where: agent => data.singles.get(agent.workspace.key)?.key === agent.ref.key
		&& !isRecent(agent.lastActivityAt, days, now) }).map(ref => ref.key));
	const faded = useWorkspaces({where: item => {
		if (!data.known || item.background || item.archivingAt || item.ref.key === activeKey || colored.has(item.ref.key)
			|| childCounts.has(item.ref.key) || item.indicator !== "done") return false;
		const single = !data.delegatedByKey.has(item.ref.key) && data.singles.get(item.ref.key);
		return single ? oldSingles.has(single.key) : !isRecent(recency(item), days, now);
	}});
	const {button: cleaner, dialog: cleanerDialog} = useCleaner({refs:faded, theme, phone:!!phone});
	const btwHost = active.workspace?.hostId ?? rest[0]?.hostId ?? pinned[0]?.hostId;
	const btw = btwHost ? <Btw key={btwHost} theme={theme} hostId={btwHost} openAgent={openAgent} phone={!!phone} onTyping={onTyping} onCovered={nativePhone ? onCovered : undefined} /> : null;
	return (
		<PhoneActions.Provider value={nativePhone ? tray : null}><View ref={frame} collapsable={false} testID="radar-list" style={{ flex: 1, minHeight: 0 }}>
			{cleanerDialog}
			{draft && <NewChatPicker workspace={draft.ref} title={draft.title} theme={theme} close={()=>setDraft(null)} onOpen={openAgent} />}
			{!phone && activity}
			{!phone && btw}
			{!phone && activity && <View testID="mira-activity-divider" style={{height:1,marginHorizontal:10,marginTop:8,marginBottom:0,backgroundColor:c.border}} />}
			<ScrollView ref={scroller} testID="radar-scroll" scrollEventThrottle={32}
				onScroll={event => { scrolled.current = event.nativeEvent.contentOffset.y; }} onScrollBeginDrag={nativePhone ? () => tray.current?.() : undefined} style={{ flex: 1, minHeight: 0 }}
				nestedScrollEnabled={!!phone} directionalLockEnabled={!!phone}
				keyboardShouldPersistTaps="handled"
				scrollIndicatorInsets={phone ? { bottom: 100 } : undefined}
				contentContainerStyle={{ paddingBottom: typing && nativePhone ? 480 : phone ? 124 : 12 }}>
				{phone && activity}
				{phone && btw}
				{phone && activity && <View style={{height:1,marginHorizontal:14,marginTop:8,marginBottom:2,backgroundColor:c.border}} />}
				{pinned.length ? (
					<>
						<Section extra={<>{cleaner}{pinned.length > 1 && !closed.pinned && pins.ready ? <PinOrderButton refs={pins.refs} singles={data.singles} save={pins.save} theme={theme} phone={!!phone} /> : null}</>} mode={mode} title={t("pinned")} count={pinned.length} collapsed={!!closed.pinned} theme={theme} onToggle={() => setClosed((s) => ({ ...s, pinned: !s.pinned }))} />
						{closed.pinned ? null : list(pins.refs, "pinned")}
					</>
				) : null}
				<Section extra={pinned.length ? null : cleaner} mode={pinned.length ? undefined : mode} title={t("workspaces")} count={rest.length} collapsed={!!closed.rest} theme={theme} onToggle={() => setClosed((s) => ({ ...s, rest: !s.rest }))} />
				{closed.rest ? null : list(rest, "rest")}
			</ScrollView>
		</View></PhoneActions.Provider>
	);
}
