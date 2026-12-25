import { checks } from "@/content/checks";
import { en, type TextKey } from "@/i18n/en";
import { t } from "@/i18n";
import { formatDate, formatUgx, parseDate, today } from "@/lib/format";
import { interestsFor, isSettled, TENURES } from "@/lib/checks";
import { mimeTypeOf } from "@/lib/proof";

it("every check has a short name", () => {
    for (const check of checks) expect(en).toHaveProperty([`check.${check.id}`]);
});

it("no text promises what the app cannot know", () => {
    for (const [key, text] of Object.entries(en)) {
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

it.each([
    ["24/12/2026", "2026-12-24"], ["4-1-2026", "2026-01-04"], ["2026-12-24", "2026-12-24"],
    ["31/02/2026", null], ["12/24/2026", null], ["", null], ["soon", null],
])("reads the date %s", (typed, expected) => expect(parseDate(typed)).toBe(expected));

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
