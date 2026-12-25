import { en, type TextKey } from "./en";
import { lg } from "./lg";

export type Language = "en" | "lg";
export type { TextKey };

const texts: Record<Language, Partial<Record<TextKey, string>>> = { en, lg };
let current: Language = "en";

/** A language is offered only once every text has been translated. */
export const languages: { id: Language; name: string }[] = [
    { id: "en" as const, name: "English" },
    ...(Object.keys(en).every((key) => key in lg) ? [{ id: "lg" as const, name: "Luganda" }] : []),
];

export function setLanguage(language: Language) {
    current = language;
}
export const getLanguage = () => current;

export function t(key: TextKey, values: Record<string, string | number> = {}): string {
    const text = texts[current][key] ?? en[key];
    return text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}

/** Picks content written per language, falling back to English. */
export function localized<T>(content: { en: T; lg?: T }): T {
    return (current === "lg" ? content.lg : undefined) ?? content.en;
}
