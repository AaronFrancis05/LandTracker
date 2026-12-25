// Draws the app icons and the splash picture from the mark. Run: node --experimental-strip-types scripts/make-icons.mts
import { createRequire } from "node:module";
import path from "node:path";

import { MARK } from "../constants/mark.ts";
import { markColors as c } from "../constants/theme.ts";

// Playwright is not a project dependency. Install it globally to run this script.
const { chromium } = createRequire(import.meta.url)("playwright");

const shade = (id: string, [from, to]: readonly [string, string], turned = false) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${turned ? 1 : 0}" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
const defs = `<defs>${shade("ground", c.ground)}${shade("grass", c.grass, true)}${shade("field", c.field)}${shade("pin", c.pin)}</defs>`;

const ground = `<rect x="-60" y="-60" width="220" height="220" fill="url(#ground)"/>`;
const land = `<path d="${MARK.side}" fill="${c.side}"/><path d="${MARK.top}" fill="url(#grass)"/><path d="${MARK.field}" fill="url(#field)"/>`;
const pin = `<ellipse cx="${MARK.foot.x}" cy="${MARK.foot.y + 0.6}" rx="8.5" ry="4" fill="${c.shadow}" opacity="0.4"/><path d="${MARK.pin}" fill="url(#pin)"/><circle cx="${MARK.hole.x}" cy="${MARK.hole.y}" r="${MARK.hole.r}" fill="${c.hole}"/>`;
const holed = `<path fill-rule="evenodd" fill="#fff" d="${MARK.pin}M${MARK.hole.x - MARK.hole.r} ${MARK.hole.y}a${MARK.hole.r} ${MARK.hole.r} 0 1 0 ${MARK.hole.r * 2} 0a${MARK.hole.r} ${MARK.hole.r} 0 1 0 ${-MARK.hole.r * 2} 0Z"/>`;

const draw = (parts: string, { box = "0 0 100 100", round = 0 } = {}) => `<svg viewBox="${box}" style="width:100%;height:100%;border-radius:${round}%">${defs}${parts}</svg>`;
// Android shows only the middle two thirds of its picture, and the drawing sits a little low in its square.
const wide = "-32 -31 164 164";
const icons: [name: string, size: number, picture: string][] = [
    ["icon", 1024, draw(ground + land + pin)],
    ["android-icon-background", 1024, `<div style="width:100%;height:100%;background:linear-gradient(${c.ground[0]},${c.ground[1]})"></div>`],
    ["android-icon-foreground", 1024, draw(land + pin, { box: wide })],
    ["android-icon-monochrome", 1024, draw(`<path d="${MARK.top}" fill="#fff" opacity="0.5"/>${holed}`, { box: wide })],
    // Only the land. components/Opening.tsx goes on from here and drops the pin on it.
    ["splash", 600, draw(land)],
    ["favicon", 64, draw(ground + land + pin, { round: 22.5 })],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, picture] of icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:transparent">${picture}</body>`);
    await page.screenshot({ path: path.join(import.meta.dirname, `../assets/images/${name}.png`), omitBackground: true });
}
await browser.close();
