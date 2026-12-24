import { colors } from "@/constants/theme";

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);

const luminance = (hex: string) => {
    const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
};

describe("text contrast is at least 4.5:1", () => {
    const surfaces = ["background", "card"] as const;
    const textColors = ["foreground", "primary", "accentText", "destructive", "success", "warning"] as const;

    it.each(surfaces.flatMap((surface) => textColors.map((text) => [text, surface] as const)))(
        "%s on %s",
        (text, surface) => {
            expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5);
        },
    );

    it("primary on accent (button text)", () => {
        expect(contrast(colors.primary, colors.accent)).toBeGreaterThanOrEqual(4.5);
    });
});
