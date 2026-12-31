// Draws the app icons and the splash picture from the mark. Run: node --experimental-strip-types scripts/make-icons.mts
import { createRequire } from "node:module";
import path from "node:path";

import { CONTOURS } from "../constants/contours.ts";
import { LOGO } from "../constants/logo.ts";
import { MARK } from "../constants/mark.ts";
import { logoColors, markColors as c } from "../constants/theme.ts";

// Playwright is not a project dependency. Install it globally to run this script.
const { chromium } = createRequire(import.meta.url)("playwright");

const { glass, handle, furrow } = MARK;
const defs = `<defs><linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.ground[0]}"/><stop offset="1" stop-color="${c.ground[1]}"/></linearGradient><clipPath id="glass"><circle cx="${glass.x}" cy="${glass.y}" r="${glass.r}"/></clipPath></defs>`;
const circle = (look: string) => `<circle cx="${glass.x}" cy="${glass.y}" r="${glass.r}" ${look}/>`;

const ground = `<rect width="100" height="100" fill="url(#ground)"/><g transform="translate(-30 -34) scale(0.7)"><path d="${CONTOURS}" fill="none" stroke="${c.iconLine}" stroke-width="1.7"/></g>`;
const hold = (color: string) => `<path d="${handle.d}" stroke="${color}" stroke-width="${handle.width}" stroke-linecap="round"/>`;
const ring = (color: string) => circle(`fill="none" stroke="${color}" stroke-width="${glass.ring}"`);
const house = (color: string, door: string) => `<path d="${MARK.house}" fill="${color}" stroke="${color}" stroke-width="${MARK.houseEdge}" stroke-linejoin="round"/><path d="${MARK.door}" fill="${door}"/>`;
const found = `<g clip-path="url(#glass)"><path d="${MARK.back}" fill="${c.back}"/>${house(c.house, c.sky)}<path d="${MARK.front}" fill="${c.front}"/><path d="${furrow.d}" fill="none" stroke="${c.back}" stroke-width="${furrow.width}"/></g>`;
const mark = hold(c.ring) + circle(`fill="${c.sky}"`) + found + ring(c.ring);
// One colour, for phones that colour the icons themselves. The door is cut out.
const single = `<mask id="door"><rect width="100" height="100" fill="#fff"/><path d="${MARK.door}" fill="#000"/></mask>${hold("#fff")}<g clip-path="url(#glass)"><g mask="url(#door)">${house("#fff", "#fff")}</g><path d="${MARK.front}" fill="#fff" opacity="0.55"/></g>${ring("#fff")}`;

const { dark } = logoColors;
const logo = LOGO.mark.map(({ part, d }) => (dark[part] === "transparent" ? "" : `<path d="${d}" fill="${dark[part]}"/>`)).join("");

const draw = (parts: string, { box = "0 0 100 100", round = 0 } = {}) => `<svg viewBox="${box}" style="width:100%;height:100%;border-radius:${round}%">${defs}${parts}</svg>`;
// Android shows only the middle two thirds of its picture, in a circle.
const wide = "-37 -37 174 174";
const icons: [name: string, size: number, picture: string][] = [
    ["icon", 1024, draw(ground + mark)],
    ["android-icon-background", 1024, draw(ground)],
    ["android-icon-foreground", 1024, draw(mark, { box: wide })],
    ["android-icon-monochrome", 1024, draw(single, { box: wide })],
    // The logo alone on green. components/Opening.tsx goes on from here.
    ["splash", 600, draw(logo, { box: LOGO.markBox })],
    ["favicon", 64, draw(ground + mark, { round: 22.5 })],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, picture] of icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:transparent">${picture}</body>`);
    await page.screenshot({ path: path.join(import.meta.dirname, `../assets/images/${name}.png`), omitBackground: true });
}
await browser.close();
