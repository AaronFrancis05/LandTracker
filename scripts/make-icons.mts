// Draws the app icons from the same plot as the app. Run: node --experimental-strip-types scripts/make-icons.mts
import { createRequire } from "node:module";
import path from "node:path";

import { colors } from "../constants/theme.ts";
import { boundaryStretches, CORNERS } from "../lib/plotShape.ts";

// Playwright is not a project dependency. Install it globally to run this script.
const { chromium } = createRequire(import.meta.url)("playwright");

const plot = (line: string, beacon: string, scale: number) => {
    const paths = boundaryStretches(1, 0).map((d) => `<path d="${d}Z" fill="none" stroke="${line}" stroke-width="7" stroke-linejoin="round"/>`);
    const beacons = CORNERS.map(([x, y]) => `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="${beacon}"/>`);
    return `<svg viewBox="0 0 100 100" style="width:${scale}%;height:${scale}%">${[...paths, ...beacons].join("")}</svg>`;
};
const icons: [name: string, size: number, background: string, picture: string][] = [
    ["icon", 1024, colors.primary, plot(colors.onPrimary, colors.beacon, 62)],
    ["android-icon-foreground", 1024, "transparent", plot(colors.onPrimary, colors.beacon, 44)],
    ["android-icon-monochrome", 1024, "transparent", plot("#ffffff", "#ffffff", 44)],
    ["splash", 512, "transparent", plot(colors.onPrimary, colors.beacon, 100)],
    ["favicon", 64, colors.primary, plot(colors.onPrimary, colors.beacon, 80)],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, background, picture] of icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}">${picture}</body>`);
    await page.screenshot({ path: path.join(import.meta.dirname, `../assets/images/${name}.png`), omitBackground: true });
}
await browser.close();
