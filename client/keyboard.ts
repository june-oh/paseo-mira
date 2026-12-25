import { useEffect, useRef } from "react";
import { Dimensions, Keyboard, Platform, type View } from "react-native";

// The list moves only when less than NEAR is left above the keyboard, and then makes SPARE.
// The gap between them lets the height change a little without moving the list.
const NEAR = 8;
const SPARE = 28;

// The phone drawer does not move for the keyboard. Report how far the keyboard hides a field, and where the field starts.
export function useReveal(onCovered?: (by: number, top: number) => void) {
	const field = useRef<View>(null);
	const typing = useRef(false);
	const top = useRef<number | null>(null);
	// The list glides for a moment. A measure on the way would move it a second time.
	const still = useRef(0);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	// Measure after the keyboard and layout settle. Move only when the field is under the keyboard.
	const check = (wait: number) => {
		if (!onCovered) return;
		clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			if (!typing.current) return;
			field.current?.measureInWindow?.((_x, y, _width, height) => {
				// Without a keyboard event, assume an iPhone keyboard covers a bit over a third.
				const limit = top.current ?? (Dimensions?.get("window").height ?? 0) * 0.62;
				const room = limit - y - height;
				if (limit > 0 && room < NEAR) { still.current = Date.now() + 450; onCovered(SPARE - room, y); }
			});
		}, Math.max(wait, still.current - Date.now()));
	};
	const reveal = () => check(300);
	// A new line makes the field taller while the keyboard stays open. Its layout is final here,
	// so follow at once instead of leaving the line under the keyboard.
	const onLayout = () => { if (typing.current) check(30); };
	const latest = useRef(reveal);
	latest.current = reveal;
	useEffect(() => {
		if (!onCovered) return;
		// The suggestion bar and other keyboards change the height without closing the keyboard.
		const listen = (["keyboardDidShow", "keyboardDidChangeFrame"] as const).map(name => Keyboard?.addListener?.(name, event => {
			const y = event.endCoordinates.screenY;
			// A closing keyboard reports the bottom of the screen.
			if (y >= (Dimensions?.get("window").height ?? Infinity)) return;
			top.current = y;
			latest.current();
		}));
		// The Android back button hides the keyboard but leaves the field focused. Typing is over then.
		if (Platform?.OS === "android") listen.push(Keyboard?.addListener?.("keyboardDidHide", () => { if (typing.current) Keyboard.dismiss(); }));
		return () => { listen.forEach(item => item?.remove()); clearTimeout(timer.current); };
	}, [!onCovered]);
	return { field, typing, reveal, onLayout };
}

// iOS pins multiline text to the top and ignores textAlignVertical, so padding places the line:
// 12 + 18 + 12 fills the 42 of a button row. Typed text can be a few pixels taller than the
// placeholder. The smaller bottom padding under a minHeight absorbs that, so typing moves nothing.
// Android sizes the field from a smaller line than it draws, which cut off the last line. A fixed line
// height makes both agree. Five lines fit before the field scrolls.
export function inputStyle(phone: boolean, multiline: boolean) {
	return { flex: 1, minWidth: 0, fontSize: phone ? 15 : 13, outlineWidth: 0, textAlignVertical: multiline ? "top" : "center", includeFontPadding: false,
		...(multiline ? { paddingTop: 12, paddingBottom: 8, minHeight: 42, maxHeight: 116, ...(Platform?.OS === "android" ? { lineHeight: 22, paddingTop: 10, maxHeight: 128 } : null) } : { minHeight: phone ? 42 : 34, paddingVertical: 0 }) } as const;
}
