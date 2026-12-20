export const defaultDays = 3;

export function parseDays(value: string | null) {
	const days = Number(value);
	return Number.isSafeInteger(days) && days > 0 && days <= 3650 ? days : null;
}

export function isRecent(at: string, days: number, now: number) {
	const timestamp = Date.parse(at);
	return !Number.isFinite(timestamp) || now - timestamp < days * 86400000;
}
