import { readFileSync } from "node:fs";

import { colors, fontSizes } from "@/constants/theme";

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);

const luminance = (hex: string) => {
    const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
};

type Color = keyof typeof colors;
const pairs = (texts: Color[], surfaces: Color[]) => surfaces.flatMap((surface) => texts.map((text) => [text, surface] as const));

it.each([
    ...pairs(["foreground", "mutedForeground", "primary", "destructive"], ["background", "paper", "soft", "sage", "selected", "notice", "done", "shareNote"]),
    ...pairs(["onPrimary", "onDark", "onDarkMuted"], ["primary"]),
    ...pairs(["placeholder"], ["background", "paper"]),
    ["onPrimary", "primaryPressed"], ["onPrimary", "destructive"], ["onDark", "shade"], ["onDarkMuted", "shade"],
] as const)("text %s on %s has a contrast of at least 4.5:1", (text, surface) => {
    expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5);
});

it("edges of controls have a contrast of at least 3:1", () => {
    for (const page of ["background", "paper", "soft"] as const) expect(contrast(colors.control, colors[page])).toBeGreaterThanOrEqual(3);
});

it("the ring and the line of what is chosen have a contrast of at least 3:1", () => {
    for (const page of ["background", "paper", "soft"] as const) expect(contrast(colors.primary, colors[page])).toBeGreaterThanOrEqual(3);
});

it("no text is smaller than 15", () => {
    expect(Math.min(...Object.values(fontSizes).map(([size]) => size))).toBeGreaterThanOrEqual(15);
});

it("Android's calendar and clock use only colours that exist", () => {
    // This file is plain JavaScript that runs when the Android project is made, so the type check does not see it.
    const used = [...readFileSync("plugins/with-material-theme.js", "utf8").matchAll(/colors\.(\w+)/g)].map(([, name]) => name);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !(name in colors))).toEqual([]);
});
