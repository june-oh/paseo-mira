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
export async function workspaceMenu(view: Controller, key: string, x: number, y: number, color: string, font: number, background: string, accent: string, t: Translate, retitle?: () => void) {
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
		if (retitle) await addMenuItem(t("retitle"), retitle);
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
// The Mira mark as a line icon, drawn like the menu's own icons so it reads as native.
const MIRA_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
	+ '<path d="M2 2h14.5"/>'
	+ '<path d="M4.5 8h15a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5v5.5l-5-5.5H4.5A2.5 2.5 0 0 1 2 13.5v-3A2.5 2.5 0 0 1 4.5 8z"/>'
	+ '<path d="M6 12h7"/>'
	+ '<path d="M2 22h9.5"/></svg>';

// Paseo's tab menu has no plugin slot. Add one item that looks like its neighbours.
async function addMenuItem(label: string, run: () => void) {
	const find = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]:not([data-mira-item])')).find(item => item.getClientRects().length);
	let sample = find();
	for (let i = 0; i < 20 && !sample; i++) { await delay(25); sample = find(); }
	const menu = sample?.parentElement;
	if (!sample || !menu || menu.querySelector("[data-mira-item]")) return;
	const item = sample.cloneNode(true) as HTMLElement;
	for (const node of [item, ...Array.from(item.querySelectorAll<HTMLElement>("*"))]) { node.removeAttribute("id"); node.removeAttribute("data-testid"); }
	item.setAttribute("data-mira-item", "retitle");
	item.removeAttribute("tabindex");
	// Copy the resting look of a neighbour that is neither focused nor hovered.
	const rest = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')).at(-1) ?? sample;
	const resting = getComputedStyle(rest).backgroundColor;
	const hover = getComputedStyle(sample).backgroundColor;
	item.style.backgroundColor = resting;
	item.addEventListener("mouseenter", () => { item.style.backgroundColor = hover === resting ? "rgba(127,127,127,0.14)" : hover; });
	item.addEventListener("mouseleave", () => { item.style.backgroundColor = resting; });
	const icons = Array.from(item.querySelectorAll("svg"));
	const slot = icons[0];
	if (slot) {
		const size = slot.getAttribute("width") ?? String(slot.getBoundingClientRect().width || 16);
		const mark = document.createElement("span");
		mark.innerHTML = MIRA_MARK;
		const svg = mark.firstElementChild as SVGElement;
		svg.setAttribute("width", size);
		svg.setAttribute("height", size);
		const width = slot.getAttribute("stroke-width");
		if (width) svg.setAttribute("stroke-width", width);
		const line = slot.querySelector("[stroke]")?.getAttribute("stroke") ?? slot.getAttribute("stroke");
		svg.setAttribute("stroke", line && line !== "currentColor" ? line : getComputedStyle(slot).color);
		slot.replaceWith(svg);
	}
	icons.slice(1).forEach(svg => svg.remove());
	const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
	let text: Node | null = walker.nextNode(), placed = false;
	for (; text; text = walker.nextNode()) {
		if (!text.textContent?.trim()) continue;
		text.textContent = placed ? "" : label;
		placed = true;
	}
	if (!placed) item.textContent = label;
	const fire = (event: Event) => {
		event.preventDefault();
		event.stopPropagation();
		const escape = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true });
		(document.activeElement ?? menu).dispatchEvent(escape);
		run();
	};
	item.addEventListener("click", fire, true);
	item.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") fire(event); }, true);
	menu.insertBefore(item, sample);
}

export async function agentTabMenu(ref: AgentRef, x: number, y: number, open: (ref: AgentRef) => void, t: Translate, retitle?: () => void) {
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
	if (retitle) await addMenuItem(t("retitle"), retitle);
}
