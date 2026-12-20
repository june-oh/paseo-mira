import type { Translate } from "./i18n";
import { mountHeader } from "./pluginHeader";
import type { AgentRef, PluginClientContext } from "@getpaseo/plugin/client";

type Controller = PluginClientContext["sidebarView"];
let busy = false;
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Keep the scrolled list visible underneath the native menu during the view swap.
function preview(background: string) {
	const list = document.querySelector<HTMLElement>('[data-testid="radar-list"]');
	if (!list) return () => {};
	const { top, left, width, height } = list.getBoundingClientRect();
	const copy = list.cloneNode(true) as HTMLElement;
	const offsets = [list, ...Array.from(list.querySelectorAll<HTMLElement>("*"))].map((el) => el.scrollTop);
	const nodes = [copy, ...Array.from(copy.querySelectorAll<HTMLElement>("*"))];
	for (const node of nodes) {
		node.removeAttribute("data-testid");
		node.removeAttribute("id");
	}
	copy.inert = true;
	copy.setAttribute("aria-hidden", "true");
	Object.assign(copy.style, { position: "fixed", top: top + "px", left: left + "px", width: width + "px", height: height + "px", overflow: "hidden", backgroundColor: background, pointerEvents: "none", zIndex: "2", fontFamily: getComputedStyle(list).fontFamily });
	const parent = document.querySelector('[data-testid="sidebar-nav-scroll"]')?.parentElement; if (!parent) return () => {}; parent.append(copy);
	nodes.forEach((node, i) => { if (offsets[i]) node.scrollTop = offsets[i]; });
	return () => copy.remove();
}

// Paseo exposes its workspace actions only inside the default sidebar.
export async function workspaceMenu(view: Controller, key: string, x: number, y: number, color: string, font: number, background: string, accent: string, t: Translate) {
	if (busy || !view.isActive("brand-sidebar")) return;
	busy = true;
	let switched = false;
	let removePreview: (() => void) | undefined;
	let removeHeader: (() => void) | undefined;
	const scrollTop = document.querySelector('[data-testid="radar-scroll"]')?.scrollTop ?? 0;
	try {
		const selector = '[data-testid="sidebar-workspace-row-' + CSS.escape(key) + '"]';
		let row = document.querySelector<HTMLElement>(selector);
		if (!row) {
			removePreview = preview(background);
			await view.selectDefault();
			switched = true;
			for (let i = 0; i < 35 && !row; i++) {
				await delay(30);
				row = document.querySelector<HTMLElement>(selector);
			}
		}
		if (!row) throw new Error(t("noWorkspace"));
		const nav = document.querySelector<HTMLElement>('[data-testid="sidebar-nav-scroll"]');
		if (switched && nav && !document.querySelector(".radar-toggle")) removeHeader = mountHeader(nav, color, font, accent, t);
		row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, view: window }));
		const visible = (selector: string) => Array.from(document.querySelectorAll(selector)).some((e) => e.getClientRects().length && !e.closest('[aria-hidden="true"]'));
		const menu = '[data-testid^="sidebar-workspace-menu-"]';
		for (let i = 0; i < 20 && !visible(menu); i++) await delay(30);
		if (!visible(menu)) throw new Error(t("noMenu"));
		if (switched) {
			while (view.isActive("default") && visible(menu)) await delay(80);
			removePreview?.();
			await delay(100);
			while (view.isActive("default") && visible('[role="dialog"][aria-modal="true"],[role="alertdialog"]')) await delay(120);
		}
	} finally {
		try {
			removeHeader?.();
			if (switched && view.isActive("default")) {
				await view.select("brand-sidebar");
				for (let i = 0; i < 15; i++) {
					await delay(20);
					const list = document.querySelector('[data-testid="radar-scroll"]');
					if (list) { list.scrollTop = scrollTop; break; }
				}
			}
		} finally { removePreview?.(); busy = false; }
	}
}



// Forward to the real tab, so relative close actions use the tab strip's order.
export async function agentTabMenu(ref: AgentRef, x: number, y: number, open: (ref: AgentRef) => void, t: Translate) {
	const selector = '[data-testid="workspace-tab-agent_' + CSS.escape(ref.id) + '"]';
	const find = () => Array.from(document.querySelectorAll<HTMLElement>(selector))
		.find((element) => element.getClientRects().length && !element.closest('[aria-hidden="true"]'));
	let tab = find();
	if (!tab) {
		open(ref);
		for (let attempt = 0; attempt < 45 && !tab; attempt++) {
			await delay(35);
			tab = find();
		}
	}
	if (!tab) throw new Error(t("noTab"));
	tab.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y, view: window }));
}
