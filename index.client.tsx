import { messages } from "./client/i18n";
import { SidebarSettings } from "./client/appearance";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { BrandBadges } from "./client/badge";
import { ClassifySettingsScreen } from "./client/settings";
import { BrandSidebar } from "./client/sidebar";

export default function contribute(client: PluginClientContext) {
	const removers: Array<() => void> = [];
	if (client.addWorkspaceRowBadgeItem) {
		removers.push(
			client.addWorkspaceRowBadgeItem({ id: "brand", title: messages.message("badges"), icon: "Tag", Component: BrandBadges }),
		);
	}
	removers.push(
		client.addSidebarView({
			id: "brand-sidebar",
			title: messages.message("sidebar"),
			description: messages.message("description"),
			Component: (props) => <BrandSidebar {...props} controller={client.sidebarView} />,
		}),
	);
	removers.push(
		client.addSettingsScreen({ id: "appearance", title: messages.message("appearance"), icon: "Palette", Component: SidebarSettings }),
		client.addSettingsScreen({ id: "classify", title: messages.message("classification"), icon: "Sparkles", Component: ClassifySettingsScreen }),
	);
	return () => {
		for (const remove of removers) remove();
	};
}
