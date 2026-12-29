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
    ...pairs(["foreground", "mutedForeground", "primary", "success", "warning", "destructive"], ["background", "surface", "paper", "soft"]),
    ["destructive", "destructiveSoft"],
    ...pairs(["onDark", "onDarkMuted", "onDarkSuccess", "onDarkProblem", "beacon"], ["dark"]),
    ["onPrimary", "primary"], ["beacon", "primary"], ["foreground", "beacon"], ["primary", "beacon"], ["dark", "beacon"], ["onPrimary", "destructive"],
] as const)("text %s on %s has a contrast of at least 4.5:1", (text, surface) => {
    expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5);
});

it("edges of controls have a contrast of at least 3:1", () => {
    for (const page of ["surface", "background", "soft"] as const) expect(contrast(colors.control, colors[page])).toBeGreaterThanOrEqual(3);
});

it("the marks of a check have a contrast of at least 3:1 with the page and with the sign inside them", () => {
    for (const mark of ["markOk", "markCareful", "markProblem"] as const) {
        for (const other of ["background", "surface", "onPrimary"] as const) expect(contrast(colors[mark], colors[other])).toBeGreaterThanOrEqual(3);
    }
});

it("no text is smaller than 15", () => {
    expect(Math.min(...Object.values(fontSizes).map(([size]) => size))).toBeGreaterThanOrEqual(15);
});
