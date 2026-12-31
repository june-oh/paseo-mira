/// <reference lib="dom" />
type Layout = { compact: boolean; platform: string };

// iPad Safari can report a desktop Mac user agent, including with a trackpad.
export function touchLayout(layout?: Layout) {
	if (!layout) return false;
	if (layout.compact || layout.platform === "ios" || layout.platform === "android") return true;
	return typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 &&
		(/iPad|iPhone|Macintosh|Android/.test(navigator.userAgent) ||
			(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches));
}

export function iPadLayout(layout?: Layout) {
	if (!layout || layout.compact) return false;
	return layout.platform === "ios" || (layout.platform === "web" && typeof navigator !== "undefined" &&
		navigator.maxTouchPoints > 0 && /iPad|Macintosh/.test(navigator.userAgent));
}
