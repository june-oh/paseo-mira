import { useLabels } from "./i18n";
import { type PluginSidebarItemProps, type PluginSurfaceProps, type PluginSidebarViewController, useSettings } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsInput, SettingsSection, SettingsSwitch, SidebarRow, useToast } from "@getpaseo/plugin/client/ui";
import { useState, useSyncExternalStore } from "react";
import { defaultDays, parseDays } from "./recency";

import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

// Older desktop versions stored the interval directly in the browser.
function legacyDays() {
	try { return parseDays(globalThis.localStorage?.getItem("icon-sidebar.recent-days") ?? null) ?? defaultDays; }
	catch { return defaultDays; }
}

const appearance = defineSettings({
	id: "appearance",
	scope: "device",
	version: 1,
	schema: z.object({
		days: z.number().int().min(1).max(3650).default(legacyDays),
		focusOnReturn: z.boolean().default(false),
	}),
});

export function useRecentDays() {
	const state = useSettings(appearance);
	return state.status === "ready" ? state.values.days : defaultDays;
}

export function useFocusOnReturn() {
	const state = useSettings(appearance);
	return state.status === "ready" && state.values.focusOnReturn;
}

const viewId = "brand-sidebar";

function useIconView(controller: PluginSidebarViewController) {
	return useSyncExternalStore(
		(listener) => controller.subscribe(listener),
		() => controller.isActive(viewId),
	);
}

// The phone header sits outside the plugin viewport. The default view puts that
// header inside its list, so it can still be reached when it fills the drawer.
export function PhoneViewToggle({ layout, controller }: PluginSidebarItemProps & { controller: PluginSidebarViewController }) {
	const { t } = useLabels();
	const active = useIconView(controller);
	const toast = useToast();
	if (!layout.compact) return null;
	return <SidebarRow icon="PanelLeft" label={t(active ? "defaultView" : "miraView")}
		onPress={() => {
			const change = active ? controller.selectDefault() : controller.select(viewId);
			void change.catch(() => toast.error(t("switchError")));
		}} />;
}

export function SidebarSettings({ controller }: PluginSurfaceProps & { controller: PluginSidebarViewController }) {
	const { t } = useLabels();
	const active = useIconView(controller);
	const [switching, setSwitching] = useState(false);
	const [failed, setFailed] = useState(false);
	const state = useSettings(appearance);
	const [draft, setDraft] = useState<string | null>(null);
	const days = state.status === "ready" ? state.values.days : defaultDays;
	const value = parseDays(draft ?? String(days));
	return (
		<SettingsSection title={t("appearance")}>
			<SettingsCard>
				<SettingsSwitch label={t("useSidebar")} hint={t("description")} value={active}
					disabled={switching} error={failed ? t("switchError") : null}
					onValueChange={async (enabled) => {
						setSwitching(true);
						setFailed(false);
						try {
							if (enabled) await controller.select(viewId);
							else if (controller.isActive(viewId)) await controller.selectDefault();
						} catch { setFailed(true); }
						finally { setSwitching(false); }
					}} />
				{state.status === "ready" && <SettingsSwitch label={t("focusOnReturn")} hint={t("focusOnReturnHint")}
					value={state.values.focusOnReturn} disabled={state.saving} error={state.saveError ? t("deviceError") : null}
					onValueChange={async (focusOnReturn) => { await state.save({ ...state.values, focusOnReturn }, state.revision); }} />}
			</SettingsCard>
			{state.status === "ready" ? <SettingsCard>
				<SettingsInput key={state.revision} label={t("days")} initialValue={String(days)}
					hint={t("daysHint")}
					onChangeText={setDraft}
					error={value === null ? t("invalid") : state.saveError ? t("deviceError") : null} />
				<SettingsAction label={t("current", { days })} hint={t("defaults")}
					disabled={state.saving || value === null || value === days} actionLabel={t("save")} onPress={async () => {
						if (value !== null && await state.save({ ...state.values, days: value }, state.revision)) setDraft(null);
					}} />
			</SettingsCard> : state.status !== "loading" ? <SettingsCard>
				<SettingsAction label={t("loadError")} error={state.error} actionLabel={t("retry")} onPress={() => void state.reload()} />
			</SettingsCard> : null}
		</SettingsSection>
	);
}

export const padLists = defineSettings({
	id: "ipad-activity", scope: "device", version: 1,
	schema: z.object({
		recent: z.boolean().default(true),
		running: z.boolean().default(true),
		waiting: z.boolean().default(true),
	}),
});
