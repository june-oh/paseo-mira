/// <reference lib="dom" />
import { useLabels, type Translate } from "./i18n";
import { useLayoutEffect } from "react";

const pinPath = "M9 3h6m-5 0v6l-4 4v2h12v-2l-4-4V3M12 15v6";
function symbol(path: string, size: number) {
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("width", String(size));
	svg.setAttribute("height", String(size));
	svg.setAttribute("aria-hidden", "true");
	const line = document.createElementNS(ns, "path");
	line.setAttribute("d", path);
	line.setAttribute("fill", "none");
	line.setAttribute("stroke", "currentColor");
	line.setAttribute("stroke-width", "2");
	line.setAttribute("stroke-linecap", "round");
	line.setAttribute("stroke-linejoin", "round");
	svg.append(line);
	return svg;
}

// Desktop/web only. The header must be outside the scrolling list.
export function mountHeader(nav: HTMLElement, color: string, font: number, accent: string, t: Translate) {
	const parent = nav.parentElement;
	if (!parent) return;
	const key = "icon-sidebar.plugins.";
	let folded = true;
	let pins = new Set<string>();
	try {
		folded = localStorage.getItem(key + "folded") !== "false";
		const saved = JSON.parse(localStorage.getItem(key + "pins") || "[]");
		if (Array.isArray(saved)) pins = new Set(saved);
	} catch {}
	const css = document.createElement("style");
	css.textContent = `
		.radar-toggle,.radar-pin { pointer-events:auto; -webkit-app-region:no-drag; border:0; background:transparent; font:inherit; color:var(--radar-color); cursor:pointer; display:flex; align-items:center; border-radius:6px; }
		.radar-toggle svg { color:var(--radar-accent); }
		.radar-toggle { flex:none; min-height:34px; padding:0 12px; gap:6px; font-size:${font}px; text-align:left; }
		.radar-toggle span { margin-left:auto; opacity:.72; }
		.radar-toggle:hover,.radar-pin:hover { background:color-mix(in srgb,currentColor 9%,transparent); }
		.radar-entry:not(.radar-hidden) { display:flex!important; flex-direction:column; box-sizing:border-box; position:relative!important; padding-right:34px!important; }
		.radar-pin { position:absolute; top:50%; right:3px; transform:translateY(-50%); width:30px; height:30px; padding:0; justify-content:center; opacity:.55; z-index:1; }
		.radar-pin:hover,.radar-pin:focus-visible { opacity:1; }
		.radar-pin[aria-pressed=true] { color:var(--radar-accent); opacity:1; }
		.radar-pin[aria-pressed=true] path { fill:currentColor; }
		.radar-pin[aria-pressed=false] svg { transform:rotate(35deg); }
		.radar-hidden { display:none!important; }
	`;
	document.head.append(css);
	const header = document.createElement("button");
	header.type = "button";
	header.className = "radar-toggle";
	header.style.setProperty("--radar-color", color);
	header.style.setProperty("--radar-accent", accent);
	const controls = new Map<Element, HTMLButtonElement>();
	function clear(row: Element) {
		controls.get(row)?.remove();
		controls.delete(row);
		row.classList.remove("radar-entry", "radar-hidden");
	}
	function save() {
		try {
			localStorage.setItem(key + "folded", String(folded));
			localStorage.setItem(key + "pins", JSON.stringify([...pins]));
		} catch {}
		sync();
	}
	header.onclick = () => {
		folded = !folded;
		save();
		nav.scrollTop = 0;
	};
	function sync() {
		const group = nav.firstElementChild?.firstElementChild;
		const rows = Array.from(group?.children ?? []);
		for (const row of controls.keys()) if (!rows.includes(row)) clear(row);
		let count = 0;
		for (const row of rows) {
			const item = row.querySelector<HTMLElement>('[data-testid^="plugin-sidebar-"],[data-testid="sidebar-overview"]');
			const id = item?.dataset.testid;
			if (!id) { clear(row); continue; }
			const title = id === "sidebar-overview" ? t("summary") : item.getAttribute("aria-label") || item.innerText.split("\n")[0] || id;
			const pinned = pins.has(id);
			if (pinned) count++;
			let pin = controls.get(row);
			if (!pin) {
				pin = document.createElement("button");
				pin.type = "button";
				pin.className = "radar-pin";
				pin.style.setProperty("--radar-color", color);
				pin.style.setProperty("--radar-accent", accent);
				pin.append(symbol(pinPath, 19));
				controls.set(row, pin);
			}
			if (pin.parentElement !== row) row.append(pin);
			row.classList.add("radar-entry");
			row.classList.toggle("radar-hidden", folded && !pinned);
			pin.title = (pinned ? t("unpin") : t("pin")) + " · " + title;
			pin.setAttribute("aria-pressed", String(pinned));
			pin.onclick = (event) => {
				event.stopPropagation();
				if (pinned) pins.delete(id);
				else pins.add(id);
				save();
				if (folded) header.focus();
			};
		}
		if (!controls.size) { header.remove(); return; }
		if (header.nextSibling !== nav) parent!.insertBefore(header, nav);
		header.setAttribute("aria-expanded", String(!folded));
		header.title = folded ? t("showPlugins") : t("hidePlugins");
		const summary = document.createElement("span");
		summary.textContent = count ? t("pinned") + " " + count : "";
		header.replaceChildren(symbol(folded ? "M9 5l7 7-7 7" : "M5 9l7 7 7-7", 20), t("plugins") + " " + controls.size, summary);
	}
	sync();
	const observer = new MutationObserver(sync);
	observer.observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-testid", "aria-label"] });
	return () => {
		observer.disconnect();
		for (const row of controls.keys()) clear(row);
		header.remove();
		css.remove();
	};
}

export function usePluginHeader(color: string, font: number, accent: string) {
	const { t } = useLabels();
	useLayoutEffect(() => {
		if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
		const nav = document.querySelector<HTMLElement>('[data-testid="sidebar-nav-scroll"]');
		if (nav) return mountHeader(nav, color, font, accent, t);
	}, [color, font, accent, t]);
}
