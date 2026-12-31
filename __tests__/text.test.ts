import { checks } from "@/content/checks";
import { en, type TextKey } from "@/i18n/en";
import { t } from "@/i18n";
import { site } from "@/i18n/site";
import { formatDate, formatUgx, today } from "@/lib/format";
import { interestsFor, isSettled, TENURES } from "@/lib/checks";
import { mimeTypeOf } from "@/lib/proof";
import { TemporaryError } from "@/lib/store/sync";
import { wordsFor } from "@/lib/useAction";

it("every check has a short name", () => {
    for (const check of checks) expect(en).toHaveProperty([`check.${check.id}`]);
});

it("no text promises what the app cannot know", () => {
    for (const [key, text] of [...Object.entries(en), ...Object.entries(site)]) {
        if (key !== "common.errorBody") expect(`${key}: ${text}`).not.toMatch(/\b(safe|verified|genuine|guaranteed)\b/i);
    }
});

it("fills in values and leaves unknown ones visible", () => {
    expect(t("result.notReady", { count: 3 })).toBe("Not ready: 3 checks left");
    expect(t("result.notReady" as TextKey)).toContain("{count}");
});

it("formats money and dates the Ugandan way", () => {
    expect(formatUgx(45000000)).toBe("UGX 45,000,000");
    expect(formatDate("2026-12-24")).toBe("24 Dec 2026");
    expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
});

it("says in plain words that there is no internet", () => {
    for (const error of [new TypeError("Network request failed"), new TypeError("Failed to fetch"), new TemporaryError("timeout")]) {
        expect(wordsFor(error)).toBe(t("common.offline"));
    }
    expect(wordsFor(new Error(t("check.tooBig")))).toBe(t("check.tooBig"));
});

it("every type of land offers a way to settle what is being sold", () => {
    for (const tenure of TENURES.filter((value) => value !== "unsure")) {
        const settled = interestsFor(tenure).filter((interest) => interest !== "unsure");
        expect(settled.every((interest) => isSettled({ tenure, interest }))).toBe(true);
    }
});

it("recognises only file types the server accepts", () => {
    expect(mimeTypeOf("image/jpg", "a")).toBe("image/jpeg");
    expect(mimeTypeOf(undefined, "file:///x/photo.HEIC")).toBe("image/heic");
    expect(mimeTypeOf("image/svg+xml", "x.svg")).toBeNull();
});
