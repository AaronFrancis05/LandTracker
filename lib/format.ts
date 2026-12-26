import { t } from "@/i18n";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] as const;

export const formatNumber = (amount: number): string => Math.round(amount).toString().replace(/\B(?=(\d{3})+$)/g, ",");

/** UGX has no decimals. */
export const formatUgx = (amount: number): string => `${amount < 0 ? "-" : ""}UGX ${formatNumber(Math.abs(amount))}`;

/** "UGX 70M" where there is little room. Only for whole millions, so the price is never rounded. */
export const formatUgxShort = (amount: number): string =>
    amount >= 1_000_000 && amount % 1_000_000 === 0 ? `UGX ${formatNumber(amount / 1_000_000)}M` : formatUgx(amount);

/** Reads "50,000,000" or "50 000 000". Null when it is not a whole number above zero. */
export function parseAmount(text: string): number | null {
    const digits = text.replace(/[,\s]/g, "");
    const value = /^\d{1,13}$/.test(digits) ? Number(digits) : 0;
    return value > 0 ? value : null;
}

/** "10:05", in the phone's own time. */
export function formatTime(value: string): string {
    const date = new Date(value);
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** A day (YYYY-MM-DD) and a time such as "9:30" as a moment on this phone. Null when the time is not real. */
export function atTime(day: string, time: string): Date | null {
    const parts = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(time.trim());
    return parts ? new Date(`${day}T${parts[1]?.padStart(2, "0")}:${parts[2]}:00`) : null;
}

/** "24 Dec 2026", from a date (YYYY-MM-DD) or a full timestamp. */
export function formatDate(value: string): string {
    const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${date.getDate()} ${t(`month.${MONTHS[date.getMonth()] ?? "jan"}`)} ${date.getFullYear()}`;
}

/** Today on this phone, as YYYY-MM-DD. */
export function today(now = new Date()): string {
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

/** Reads a date typed as 24/12/2026, 24-12-2026 or 2026-12-24. Returns null if it is not a real date. */
export function parseDate(text: string): string | null {
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text.trim());
    const local = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(text.trim());
    const [year, month, day] = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3], local[2], local[1]] : [];
    if (!year || !month || !day) return null;
    const value = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}
