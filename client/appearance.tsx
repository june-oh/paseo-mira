import { useLabels } from "./i18n";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsInput, SettingsSection } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { defaultDays, parseDays } from "./recency";

const key = "icon-sidebar.recent-days";
const changed = "workspace-radar:recent-days";
function readDays() {
	try { return parseDays(localStorage.getItem(key)) ?? defaultDays; }
	catch { return defaultDays; }
}

export function useRecentDays() {
	const [days, setDays] = useState(readDays);
	useEffect(() => {
		if (typeof window === "undefined") return;
		const update = () => setDays(readDays());
		window.addEventListener(changed, update);
		window.addEventListener("storage", update);
		return () => {
			window.removeEventListener(changed, update);
			window.removeEventListener("storage", update);
		};
	}, []);
	return days;
}

export function SidebarSettings(_props: PluginSurfaceProps) {
	const { t } = useLabels();
	const days = useRecentDays();
	const [draft, setDraft] = useState(String(days));
	const [saveFailed, setSaveFailed] = useState(false);
	const value = parseDays(draft);
	return (
		<SettingsSection title={t("appearance")}>
			<SettingsCard>
				<SettingsInput label={t("days")} initialValue={String(days)}
					hint={t("daysHint")}
					onChangeText={(text) => { setDraft(text); setSaveFailed(false); }}
					error={value === null ? t("invalid") : saveFailed ? t("deviceError") : null} />
				<SettingsAction label={t("current", { days })} hint={t("defaults")}
					disabled={value === null || value === days} actionLabel={t("save")} onPress={() => {
						if (value === null) return;
						try {
							localStorage.setItem(key, String(value));
							window.dispatchEvent(new Event(changed));
						} catch { setSaveFailed(true); }
					}} />
			</SettingsCard>
		</SettingsSection>
	);
}
