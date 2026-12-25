import { t } from "@/i18n";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] as const;

/** UGX has no decimals. */
export function formatUgx(amount: number): string {
    const digits = Math.round(Math.abs(amount)).toString().replace(/\B(?=(\d{3})+$)/g, ",");
    return `${amount < 0 ? "-" : ""}UGX ${digits}`;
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
