import { useEffect, useRef } from "react";
import { Dimensions, Keyboard, type View } from "react-native";

// The phone drawer does not move for the keyboard. Report how far the keyboard hides a field.
export function useReveal(onCovered?: (by: number) => void) {
	const field = useRef<View>(null);
	const typing = useRef(false);
	const top = useRef<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	// Measure after the keyboard and layout settle. Move only when the field is under the keyboard.
	const reveal = () => {
		if (!onCovered) return;
		clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			if (!typing.current) return;
			field.current?.measureInWindow?.((_x, y, _width, height) => {
				// Without a keyboard event, assume an iPhone keyboard covers a bit over a third.
				const limit = top.current ?? (Dimensions?.get("window").height ?? 0) * 0.62;
				const hidden = y + height + 8 - limit;
				if (limit > 0 && hidden > 0) onCovered(hidden);
			});
		}, 300);
	};
	const latest = useRef(reveal);
	latest.current = reveal;
	useEffect(() => {
		if (!onCovered) return;
		const shown = Keyboard?.addListener?.("keyboardDidShow", event => { top.current = event.endCoordinates.screenY; latest.current(); });
		return () => { shown?.remove(); clearTimeout(timer.current); };
	}, [!onCovered]);
	return { field, typing, reveal };
}

// iOS pins multiline text to the top and ignores textAlignVertical. Equal padding around one
// line centers it, so the field needs no minHeight there. 12 + 18 + 12 matches the 42 of a button row.
export function inputStyle(phone: boolean, multiline: boolean) {
	return { flex: 1, minWidth: 0, fontSize: phone ? 15 : 13, outlineWidth: 0, textAlignVertical: "center", includeFontPadding: false,
		...(multiline ? { paddingTop: 12, paddingBottom: 12, maxHeight: 116 } : { minHeight: phone ? 42 : 34, paddingVertical: 0 }) } as const;
}
