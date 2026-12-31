/**
 * Makes the web page that describes Ttaka: https://ttaka.vercel.app. Everything that people do happens in the phone app.
 *
 *   npm run site
 *
 * It writes plain pages into dist/site and needs no packages. Checks, privacy text, colours and logo are the ones of the app.
 */
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { LOGO } from "../constants/logo.ts";
import { colors, logoColors } from "../constants/theme.ts";
import { checks } from "../content/checks/index.ts";
import { consent } from "../content/consent.ts";
import type { Source } from "../content/types.ts";
import { en } from "../i18n/en.ts";
import { site } from "../i18n/site.ts";

const HOME = "https://ttaka.vercel.app";
const root = fileURLToPath(new URL("..", import.meta.url));
const out = `${root}dist/site/`;

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const w = (key: keyof typeof site) => esc(site[key]);
const app = (key: keyof typeof en) => esc(en[key]);
const all = <T,>(items: readonly T[], write: (item: T, index: number) => string) => items.map(write).join("\n");

const mark = (look: Record<string, string>, size: number) =>
    `<svg width="${size}" height="${Math.round(size * 1.06)}" viewBox="${LOGO.markBox}" aria-hidden="true">${all(LOGO.mark.filter(({ part }) => look[part] !== "transparent"), ({ part, d }) => `<path d="${d}" fill="${look[part]}"/>`)}</svg>`;
const word = (fill: string, size: number) => `<svg width="${size}" height="${Math.round(size * 0.3056)}" viewBox="${LOGO.wordBox}" role="img" aria-label="Ttaka"><path d="${LOGO.word}" fill="${fill}" fill-rule="evenodd"/></svg>`;
const screen = (name: string, alt: keyof typeof site, more = "") => `<img class="screen ${more}" src="/screens/${name}.webp" width="720" height="1480" alt="${w(alt)}"${more.includes("first") ? "" : ' loading="lazy"'}>`;

const page = ({ title, path, body, hidden = false, script = "" }: { title: string; path: string; body: string; hidden?: boolean; script?: string }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${w("description")}">
${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${HOME}${path}">`}
<meta property="og:title" content="${title}">
<meta property="og:description" content="${w(hidden ? "open.lead" : "description")}">
<meta property="og:image" content="${HOME}/share.jpg">
<meta property="og:type" content="website">
<meta name="theme-color" content="${colors.background}">
<link rel="icon" href="/favicon.png">
<link rel="preload" href="/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">${script}
</head>
<body>
<a class="skip" href="#page">${w("skip")}</a>
<header class="top">
<a class="logo" href="/">${mark(logoColors.light, 34)}${word(logoColors.light.word, 78)}</a>
<nav><a href="/#checks">${w("nav.checks")}</a><a href="/#abroad">${w("nav.abroad")}</a><a href="/#selling">${w("nav.sell")}</a></nav>
</header>
<main id="page">
${body}
</main>
<footer class="foot">
<p>${app("about.notGovernment").split(". ").slice(0, 2).join(". ")}.</p>
<nav><a href="/">${w("foot.home")}</a><a href="/privacy">${w("foot.privacy")}</a><a href="/delete-account">${w("foot.delete")}</a></nav>
</footer>
</body>
</html>
`;

// ---------------------------------------------------------------- the front page
const TYPES = ["title", "kibanja", "lease", "customary"] as const;
const typesOf = ({ appliesTo }: (typeof checks)[number]) => TYPES.filter((type) => appliesTo.includes("all") || appliesTo.includes(type));
const sources = (list: readonly Source[]) => (list.length > 0 ? `<p class="from">${w("checks.from")}: ${list.map(({ title, url }) => `<a href="${esc(url)}" rel="noreferrer">${esc(title)}</a>`).join(", ")}</p>` : "");
const drafts = checks.some(({ reviewedBy }) => !reviewedBy);

const front = `<section class="hero">
<div class="say">
<h1>${w("hero.title")}</h1>
<p class="lead">${w("hero.lead")}</p>
<p><a class="button" href="#checks">${w("hero.button")}</a></p>
<p class="quiet">${w("hero.stores")}</p>
</div>
<div class="plot"><img class="land" src="/photos/grass.jpg" width="760" height="437" alt="">${screen("file", "screen.file", "first")}</div>
</section>

<section class="checks" id="checks">
<div class="choose">
<h2>${w("checks.title")}</h2>
<fieldset><legend>${w("checks.lead")}</legend>
${all(TYPES, (type, index) => `<label><input type="radio" name="type" id="is-${type}"${index === 0 ? " checked" : ""}><span>${app(`interest.${type}`)}<small>${app(`interest.${type}Help`)}</small></span></label>`)}
</fieldset>
${all(TYPES, (type) => `<p class="count for-${type}">${w("checks.count").replace("{count}", String(checks.filter((check) => typesOf(check).includes(type)).length))}</p>`)}
${drafts ? `<p class="quiet">${w("checks.draft")}</p>` : ""}
</div>
<ol>
${all(checks, (check) => `<li class="${typesOf(check).map((type) => `for-${type}`).join(" ")}"><details><summary>${esc(check.en.question)}</summary><p>${esc(check.en.why)}</p>${sources(check.sources)}</details></li>`)}
</ol>
</section>

<section class="row proof">
<div class="say">
<h2>${w("proof.title")}</h2>
<p>${w("proof.lead")}</p>
<p>${w("proof.more")}</p>
<p>${w("proof.report")}</p>
</div>
<div class="pair">${screen("check", "screen.check")}${screen("report", "screen.report", "lower")}</div>
</section>

<section class="abroad" id="abroad">
<div class="row">
<div class="say">
<h2>${w("abroad.title")}</h2>
<p>${w("abroad.lead")}</p>
<h3>${w("abroad.video")}</h3>
<p>${w("abroad.videoBody")}</p>
<h3>${w("abroad.found")}</h3>
<p>${w("abroad.foundBody")}</p>
<p class="end">${w("abroad.control")}</p>
</div>
<div class="pair">${screen("call", "screen.call", "lower")}${screen("visit", "screen.visit")}</div>
</div>
</section>

<section class="row sell" id="selling">
<div class="one">${screen("listing", "screen.listing")}</div>
<div class="say">
<h2>${w("sell.title")}</h2>
<p>${w("sell.lead")}</p>
<ul>${all(["sell.place", "sell.agree", "sell.proof", "sell.rank"] as const, (key) => `<li>${w(key)}</li>`)}</ul>
</div>
</section>

<section class="not">
<div>
<h2>${w("not.title")}</h2>
<dl>${all(["owner", "money", "search", "promise"] as const, (key) => `<div><dt>${w(`not.${key}`)}</dt><dd>${w(`not.${key}Body`)}</dd></div>`)}</dl>
</div>
</section>
<p class="examples">${w("foot.examples")}</p>`;

// ---------------------------------------------------------------- the pages that the app stores ask for
const privacy = `<article class="text">
<h1>${app("privacy.title")}</h1>
${consent.reviewedBy ? "" : `<p class="draft">${app("consent.draft")}</p>`}
${all(consent.en.parts, ({ title, points }) => `<h2>${esc(title)}</h2>\n${all(points, (point) => `<p>${esc(point)}</p>`)}`)}
<h2>${app("about.title")}</h2>
<p>${app("about.notGovernment")}</p>
<p>${esc(consent.en.age)}</p>
${sources(consent.sources)}
</article>`;

const deleting = `<article class="text">
<h1>${app("deleteAccount.title")}</h1>
<p>${app("deleteAccount.what")} ${app("deleteAccount.undo")}.</p>
<h2>${app("deleteAccount.how")}</h2>
<ol class="steps"><li>${w("delete.start")}</li><li>${app("deleteAccount.step1")}</li><li>${app("deleteAccount.step2")}</li><li>${app("deleteAccount.step3")}</li></ol>
<p>${w("delete.before")}</p>
</article>`;

// ---------------------------------------------------------------- a link that somebody sent
const open = `<article class="text open" id="open" data-visit="${w("open.visit")}" data-agree="${w("open.agree")}" data-r="${w("open.r")}" data-land="${w("open.land")}" data-broken="${w("open.broken")}">
<h1>${w("open.title")}</h1>
<p class="lead">${w("open.lead")}</p>
<p><a class="button" id="go" hidden>${w("open.button")}</a></p>
<p class="computer">${w("open.phone")}</p>
<div class="none"><h2>${w("open.none")}</h2>
<p>${w("open.noneBody")}</p></div>
</article>`;

const lost = `<article class="text"><h1>${w("lost.title")}</h1><p class="lead">${w("lost.body")}</p><p><a class="button" href="/">${w("foot.home")}</a></p></article>`;

// ---------------------------------------------------------------- write
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}photos`, { recursive: true });
cpSync(`${root}site/screens`, `${out}screens`, { recursive: true });
copyFileSync(`${root}site/share.jpg`, `${out}share.jpg`);
copyFileSync(`${root}site/open.js`, `${out}open.js`);
copyFileSync(`${root}assets/photos/grass.jpg`, `${out}photos/grass.jpg`);
copyFileSync(`${root}assets/fonts/archivo.woff2`, `${out}archivo.woff2`);
copyFileSync(`${root}assets/images/favicon.png`, `${out}favicon.png`);
writeFileSync(`${out}site.css`, `:root{${Object.entries(colors).map(([name, value]) => `--${name}:${value}`).join(";")}}\n${readFileSync(`${root}site/site.css`, "utf8")}`);
const pages = {
    index: page({ title: w("title"), path: "/", body: front }),
    privacy: page({ title: `${app("privacy.title")} | Ttaka`, path: "/privacy", body: privacy }),
    "delete-account": page({ title: `${app("deleteAccount.title")} | Ttaka`, path: "/delete-account", body: deleting }),
    open: page({ title: w("open.title"), path: "/open", body: open, hidden: true, script: '\n<script src="/open.js" defer></script>' }),
    404: page({ title: `${w("lost.title")} | Ttaka`, path: "/404", body: lost, hidden: true }),
};
for (const [name, html] of Object.entries(pages)) writeFileSync(`${out}${name}.html`, html);
console.log(`Made ${Object.keys(pages).length} pages in dist/site.`);
