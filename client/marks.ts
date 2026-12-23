type RGB = [number, number, number];
type Colors = { surface0: string; foreground: string; accent: string };

const hues: Record<string, string> = {
	linkedin: "#377cc7", instagram: "#cb537b", confluence: "#457fdb", dify: "#477ad8",
	naver: "#289c69", microsoftedge: "#2484bd", googledrive: "#4386ce", gmail: "#d05d50",
	huggingface: "#cb912d", npm: "#ca534f", kakao: "#c49a22", fastmail: "#478fc7", cohere: "#9570bb", paseo: "#3f9a6b",
};

function rgb(input: string): RGB | null {
	const hex = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(input)?.[1];
	if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
	if (/^#[0-9a-f]{3}$/i.test(input)) return rgb("#" + input.slice(1).split("").map((x) => x + x).join(""));
	const channels = /^rgba?\(\s*(\d+)[, ]+([\d]+)[, ]+(\d+)/i.exec(input);
	return channels ? channels.slice(1, 4).map(Number) as RGB : null;
}

const mix = (a: RGB, b: RGB, f: number) => a.map((v, i) => Math.round(v + (b[i] - v) * f)) as RGB;
const hex = (a: RGB) => "#" + a.map((v) => v.toString(16).padStart(2, "0")).join("");
function light(a: RGB) {
	return a.reduce((sum, value, i) => {
		const c = value / 255;
		return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	}, 0);
}
function contrast(a: RGB, b: RGB) {
	const x = light(a), y = light(b);
	return (Math.max(x,y) + 0.05) / (Math.min(x,y) + 0.05);
}

// Use the host surface and foreground as the two ends of the same tonal scale.
export function markPalette(colors: Colors, name: string, hue?: string) {
	const bg = rgb(colors.surface0);
	const text = rgb(colors.foreground);
	if (!text || !bg) return { tile: colors.surface0, ink: colors.foreground };
	const dark = light(bg) < light(text);
	const seed = rgb(hue ?? hues[name] ?? "") ?? mix(bg, text, 0.55);
	const tile = mix(bg, seed, dark ? 0.34 : 0.18);
	let ink = mix(seed, text, dark ? 0.46 : 0.23);
	for (let i = 0; i < 8 && contrast(ink, tile) < 4.5; i++) ink = mix(ink, text, 0.18);
	if (contrast(ink, tile) < 4.5) ink = light(tile) > 0.179 ? [0,0,0] : [255,255,255];
	return { tile: hex(tile), ink: hex(ink) };
}

// Corrections in a 16px tile. Dense solid marks need more air than outline drawings.
const offsets: Record<string, [number, number]> = {
	vercel: [0, -0.75], googledrive: [0, -0.35], kakao: [0, 0.25], github: [0, 0.2],
	FileSearch: [0.4, 0], FilePenLine: [-0.3, -0.2], Cake: [0, -0.65], Car: [0, -0.6],
	Microscope: [0, -0.35], Presentation: [0, 0.25], Briefcase: [0, 0.35], PenLine: [0, -0.3],
	FlaskConical: [0, -0.3], Bot: [0, -0.25],
};
const widths: Record<string, number> = { paseo: 12, naver: 10, linkedin: 10, npm: 10, cohere: 10, dify: 13, kakao: 12, x: 11, Code: 14, AudioLines: 14 };
export function markBox(name: string, size: number, solid: boolean) {
	const scale = size / 16;
	const [x,y] = offsets[name] ?? [0,0];
	const width = Math.round((widths[name] ?? (solid ? 11 : 13)) * scale);
	return { width, x: x * scale, y: y * scale };
}

export function themeSvg(svg: string) {
	return svg.replace(/(fill|stroke)="#[0-9a-f]{6}"/gi, '$1="currentColor"');
}

export function markPaletteForLogo(ink: string) {
	const color = rgb(ink);
	return color && light(color) > 0.36;
}
