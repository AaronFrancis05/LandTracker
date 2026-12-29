// Writes components/ui/icons.ts from Phosphor Icons (MIT). To add an icon, add its name here and run: npm run icons
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const NAMES = `
eye-slash arrow-left arrow-right caret-down caret-right plus magnifying-glass magnifying-glass-bold sliders-horizontal
map-trifold map-trifold-fill chat-circle chat-circle-fill book-open book-open-fill gear-six gear-six-fill
circle-dashed check-circle-fill chat-circle-text-fill warning-circle-fill warning-fill minus-circle-fill list-checks
circle check-square-fill square info warning-circle
arrow-square-out arrow-counter-clockwise arrows-clockwise arrows-left-right buildings calendar-blank camera chat-circle-text clipboard-text clock cloud-check
crosshair device-mobile download-simple envelope-simple eye file file-magnifying-glass file-pdf file-text flag folder-simple
handshake hard-drives house-line identification-card image key link-simple lock-simple map-pin paper-plane-right-fill pencil-simple phone
prohibit question scales share-network sign-out storefront tag trash trend-up user user-plus users users-three certificate ruler factory plant
check-bold exclamation-mark-bold dots-three-bold minus-bold
x-bold
`.trim().split(/\s+/);

const assets = path.join(import.meta.dirname, "../node_modules/@phosphor-icons/core/assets");
const lines = NAMES.sort().map((name) => {
    const weight = /-(fill|bold)$/.exec(name)?.[1] ?? "regular";
    const svg = readFileSync(path.join(assets, weight, `${name}.svg`), "utf8");
    const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
    if (paths.length === 0) throw new Error(`No path in ${name}`);
    return `    "${name}": "${paths.join("")}",`;
});
writeFileSync(
    path.join(import.meta.dirname, "../components/ui/icons.ts"),
    `// Made by scripts/icon-paths.mts from Phosphor Icons, (c) 2023 Phosphor Icons, MIT licence. Do not edit by hand.
export const iconPaths = {
${lines.join("\n")}
} as const;
`,
);
console.log(`Wrote ${NAMES.length} icons.`);
