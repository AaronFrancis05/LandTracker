// Writes what an advocate and a translator need, from the same content the app uses.
// Run: npm run review:pack
import { writeFileSync } from "node:fs";

import { checks } from "../content/checks/index.ts";
import { CONSENT_VERSION, consentPoints } from "../content/consent.ts";
import { guides } from "../content/guides/index.ts";
import { sellerTerms } from "../content/seller-terms.ts";
import type { Reviewable } from "../content/types.ts";
import { en } from "../i18n/en.ts";

const GROUPS = { all: "every land", title: "land with a title", lease: "a lease", kibanja: "a kibanja", customary: "customary land" };
const lines = (items: readonly string[]) => items.map((item) => `- ${item}`);
const sourcesOf = ({ sources }: Reviewable) =>
    sources.length > 0 ? sources.map(({ title, url }) => `[${title}](${url})`).join("; ") : "**None. Please give one, or say that this is practice and not law.**";
const answer = (item: Reviewable) => [
    `**Sources:** ${sourcesOf(item)}`, "",
    item.reviewedBy ? `Reviewed by ${item.reviewedBy} on ${item.reviewedOn}.` : "**Correct as written?** yes / no", "", "**Changes:**", "", "---", "",
];

const pack = [
    "# LandTracker: text for an advocate to review", "",
    "Made by `npm run review:pack`. Do not edit the wording here: write your changes under each item, and they will be made in the app.", "",
    "LandTracker helps people in Uganda check land before they pay. It is not the land registry and never says that land is safe. **The live app hides the",
    "checks, the guides and the seller agreement until an advocate has approved them.** The sign-up text is already in use and must be approved before the pilot. Your name and the date appear beside each item you approve.", "",
    "For each item, please say:", "", "1. Is it correct under Ugandan law today? Is anything missing or misleading?", "2. Which law or official document supports it?",
    "3. Is a check marked \"critical\" really one that should stop a buyer from paying?", "", "Name:", "", "Date:", "", "## The checks", "",
    ...checks.flatMap((check, index) => [
        `### ${index + 1}. ${check.en.question}`, "",
        `Used for ${check.appliesTo.map((group) => GROUPS[group]).join(" and ")}. ${check.critical ? "**Critical: a problem here means \"Stop\".**" : "Not critical."} Based on ${check.basis}. (\`${check.id}\`)`, "",
        `**Why:** ${check.en.why}`, "", "**How:**", "", ...lines(check.en.howTo), "", `**Who to see:** ${check.en.whoToSee}`, "", `**If there is a problem:** ${check.en.ifProblem}`, "", ...answer(check),
    ]),
    "## The guides", "",
    ...guides.flatMap((guide) => [
        `### ${guide.en.title}`, "", guide.en.summary, "",
        ...guide.en.sections.flatMap(({ heading, paragraphs = [], steps = [] }) => [`**${heading}**`, "", ...paragraphs.flatMap((text) => [text, ""]), ...(steps.length > 0 ? [...lines(steps), ""] : [])]),
        ...answer(guide),
    ]),
    `## What people agree to when they sign up (${CONSENT_VERSION})`, "", ...lines(consentPoints.en), "", "**Is this enough for consent under the Data Protection and Privacy Act, including storage outside Uganda?** yes / no", "", "**Changes:**", "", "---", "",
    `## What sellers agree to (${sellerTerms.version})`, "", "A draft. Please write the real agreement, including commission, refunds, complaints and how to appeal when a listing is removed.", "", ...lines(sellerTerms.en), "", ...answer(sellerTerms),
    "## Questions", "",
    ...lines([
        "Does bringing buyers and sellers together and earning commission make LandTracker a real estate agent? Must it register with the Financial Intelligence Authority before the first commission?",
        "Has the Real Estate Bill become law, and does LandTracker need a licence to be paid?",
        "How long must records of a seller's ID be kept, and how long may they be kept?",
        "When a buyer skips the checks, may the same amount go to a fund that pays for searches for people who cannot afford them? How should it be set up?",
    ]), "",
];
writeFileSync("review/ADVOCATE.md", pack.join("\n"));

const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
const rows: [string, string][] = [
    ...Object.entries(en),
    ...consentPoints.en.map((text, index): [string, string] => [`consent.${index}`, text]),
    ...sellerTerms.en.map((text, index): [string, string] => [`sellerTerms.${index}`, text]),
    ...checks.flatMap(({ id, en: text }): [string, string][] => [
        [`check.${id}.question`, text.question], [`check.${id}.why`, text.why], ...text.howTo.map((step, index): [string, string] => [`check.${id}.howTo.${index}`, step]),
        [`check.${id}.whoToSee`, text.whoToSee], [`check.${id}.ifProblem`, text.ifProblem],
    ]),
    ...guides.flatMap(({ id, en: text }): [string, string][] => [
        [`guide.${id}.title`, text.title], [`guide.${id}.summary`, text.summary],
        ...text.sections.flatMap(({ heading, paragraphs = [], steps = [] }, index): [string, string][] => [
            [`guide.${id}.${index}.heading`, heading], ...paragraphs.map((item, n): [string, string] => [`guide.${id}.${index}.paragraph.${n}`, item]), ...steps.map((item, n): [string, string] => [`guide.${id}.${index}.step.${n}`, item]),
        ]),
    ]),
];
writeFileSync("review/luganda.csv", "\uFEFF" + ["Name (do not change),English,Luganda", ...rows.map(([name, text]) => `${cell(name)},${cell(text)},`)].join("\r\n") + "\r\n");
console.log(`review/ADVOCATE.md: ${checks.length} checks, ${guides.length} guides. review/luganda.csv: ${rows.length} texts.`);
