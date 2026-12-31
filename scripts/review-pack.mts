// Writes what an advocate and a translator need, from the same content the app uses.
// Run: npm run review:pack
import { writeFileSync } from "node:fs";

import { checks } from "../content/checks/index.ts";
import { consent } from "../content/consent.ts";
import { guides } from "../content/guides/index.ts";
import { money } from "../content/money.ts";
import { buying, signing } from "../content/abroad.ts";
import { peopleNotice } from "../content/people-notice.ts";
import { sellerTerms } from "../content/seller-terms.ts";
import type { Reviewable } from "../content/types.ts";
import { en } from "../i18n/en.ts";

const BASIS = { law: "law", practice: "practice, not law", law_and_practice: "law and practice", disputed: "a government rule whose legal force is disputed" };
// The draft answers use the numbers 1 to 20, so the newest check goes last here.
const numbered = [...checks].sort((a, b) => Number(a.id === "buyer_citizenship") - Number(b.id === "buyer_citizenship"));
const GROUPS = { all: "every land", title: "land with a title", lease: "a lease", kibanja: "a kibanja", customary: "customary land" };
const lines = (items: readonly string[]) => items.map((item) => `- ${item}`);
const sourcesOf = ({ sources }: Reviewable) =>
    sources.length > 0 ? sources.map(({ title, url }) => `[${title}](${url})`).join("; ") : "**None. Please give one, or say that this is practice and not law.**";
const answer = (item: Reviewable) => [
    `**Sources:** ${sourcesOf(item)}`, "",
    item.reviewedBy ? `Reviewed by ${item.reviewedBy} on ${item.reviewedOn}.` : "**Correct as written?** yes / no", "", "**Changes:**", "", "---", "",
];

const pack = [
    "# Ttaka: text for an advocate to review", "",
    "Made by `npm run review:pack`. Do not edit the wording here: write your changes under each item, and they will be made in the app.", "",
    "Ttaka helps people in Uganda check land before they pay. It is not the land registry and never says that land is safe. **The app already shows",
    "these texts, with a label that says an advocate has not reviewed them.** Your name and the date appear beside each item you approve.", "",
    "The wording follows the document \"LandTracker legal review: draft answers for the advocate\". No advocate has signed that document. LandTracker is the old name of Ttaka.", "",
    "For each item, please say:", "", "1. Is it correct under Ugandan law today? Is anything missing or misleading?", "2. Which law or official document supports it?",
    "3. Is a check marked \"critical\" really one that should stop a buyer from paying?", "", "Name:", "", "Date:", "", "## The checks", "",
    ...numbered.flatMap((check, index) => [
        `### ${index + 1}. ${check.en.question}`, "",
        `Used for ${check.appliesTo.map((group) => GROUPS[group]).join(" and ")}. ${check.critical ? "**Critical: a problem here means \"Stop\".**" : "Not critical."} Based on ${BASIS[check.basis]}. (\`${check.id}\`)`, "",
        `**Why:** ${check.en.why}`, "", "**How:**", "", ...lines(check.en.howTo), "", `**Who to see:** ${check.en.whoToSee}`, "", `**If there is a problem:** ${check.en.ifProblem}`, "", ...(check.en.warning ? [`**Only a warning, not \"Stop\":** ${check.en.warning.when} ${check.en.warning.then}`, ""] : []), ...answer(check),
    ]),
    "## The guides", "",
    ...guides.flatMap((guide) => [
        `### ${guide.en.title}`, "", guide.en.summary, "",
        ...guide.en.sections.flatMap(({ heading, paragraphs = [], steps = [] }) => [`**${heading}**`, "", ...paragraphs.flatMap((text) => [text, ""]), ...(steps.length > 0 ? [...lines(steps), ""] : [])]),
        ...answer(guide),
    ]),
    `## What people agree to when they sign up (${consent.version})`, "", "Square brackets are facts the company must supply.", "", ...consent.en.parts.flatMap(({ title, points }) => [`**${title}**`, "", ...lines(points), ""]), consent.en.age, "", "Two boxes, both empty at first:", "", ...lines(consent.en.agree), "", `**Sources:** ${sourcesOf(consent)}`, "", "**Is this enough for consent under the Data Protection and Privacy Act, including storage outside Uganda?** yes / no", "", "**Changes:**", "", "---", "",
    "## What users send to the people they record", "", "A draft written for the app, not taken from the draft answers. The app does not show this one yet. Square brackets are facts the company must supply.", "", peopleNotice.en, "", ...answer(peopleNotice),
    `## What sellers agree to (${sellerTerms.version})`, "", "A draft. Square brackets are business decisions that nobody has made yet.", "", ...lines(sellerTerms.en), "", ...answer(sellerTerms),
    "## Buying from abroad: who may buy what", "", "**A Ugandan citizen:**", "", ...lines(buying.en.citizen), "", "**Not a Ugandan citizen:**", "", ...lines(buying.en.other), "", "**Not allowed for them:**", "", ...lines(buying.en.otherNot), "", buying.en.twoPassports, "", ...answer(buying),
    "## Signing from abroad (power of attorney)", "", ...lines(signing.en.steps), "", "**It must not let them:**", "", ...lines(signing.en.never), "", ...answer(signing),
    "## When somebody asks for money", "", "Advice written for the app, not law.", "", "**Never pay to:**", "", ...lines(money.en.never), "", "**If you already paid:**", "", ...lines(money.en.already), "", ...answer(money),
    "## Questions", "",
    ...lines([
        "Plot size: can a Ministry circular set a binding minimum of 450 square metres? Is it right to stop a buyer of a new, smaller plot, and only to warn when the plot already has a title or lawful permission?",
        "How old may a search letter be? The app warns after 14 days.",
        "Should the app say \"licensed surveyor\", as the Survey Act does, or \"registered surveyor\"?",
        "Has the July 2026 notice that stopped LC1 chairpersons witnessing land deals ended?",
        "Citizenship: what should the app tell a non-citizen who is taking a lease of 99 years or less, or buying a kibanja or customary land? Today the answer is always \"Stop\".",
        "Three points have no check of their own: a road that a vehicle can use, a kibanja left unused for three years or more, and registering the transfer after payment. Should they?",
        "Has Mary Sentamu v Mwedde been appealed?",
        "Does bringing buyers and sellers together and earning commission make Ttaka a real estate agent? Must it register with the Financial Intelligence Authority before the first commission?",
        "Has the Real Estate Bill become law, and does Ttaka need a licence to be paid?",
        "How long must records of a seller's ID be kept, and how long may they be kept?",
        "When a buyer skips the checks, may the same amount go to a fund that pays for searches for people who cannot afford them? How should it be set up?",
    ]), "",
];
writeFileSync("review/ADVOCATE.md", pack.join("\n"));

const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
const MAY_CHANGE = "Please translate this last. The sign-up text may still change: an advocate has not approved it.";
const DRAFT = "Draft: an advocate may still change this.";
const note = (name: string) => (name.startsWith("consent.") ? MAY_CHANGE : /^(sellerTerms|guide|money|buying|signing)\.|^peopleNotice$|^check\.\w+\.\w/.test(name) ? DRAFT : "");
const rows: [string, string][] = [
    ...Object.entries(en),
    ...consent.en.parts.flatMap(({ title, points }, part): [string, string][] => [[`consent.part.${part}`, title], ...points.map((text, index): [string, string] => [`consent.part.${part}.${index}`, text])]),
    ["consent.age", consent.en.age],
    ...(["citizen", "other", "otherNot"] as const).flatMap((list) => buying.en[list].map((text, index): [string, string] => [`buying.${list}.${index}`, text])),
    ["buying.twoPassports", buying.en.twoPassports],
    ...signing.en.steps.map((text, index): [string, string] => [`signing.steps.${index}`, text]),
    ...signing.en.never.map((text, index): [string, string] => [`signing.never.${index}`, text]),
    ...money.en.never.map((text, index): [string, string] => [`money.never.${index}`, text]),
    ...money.en.already.map((text, index): [string, string] => [`money.already.${index}`, text]),
    ...consent.en.agree.map((text, index): [string, string] => [`consent.box.${index}`, text]),
    ["peopleNotice", peopleNotice.en],
    ...sellerTerms.en.map((text, index): [string, string] => [`sellerTerms.${index}`, text]),
    ...checks.flatMap(({ id, en: text }): [string, string][] => [
        [`check.${id}.question`, text.question], [`check.${id}.why`, text.why], ...text.howTo.map((step, index): [string, string] => [`check.${id}.howTo.${index}`, step]),
        [`check.${id}.whoToSee`, text.whoToSee], [`check.${id}.ifProblem`, text.ifProblem],
        ...(text.warning ? [[`check.${id}.warning.when`, text.warning.when], [`check.${id}.warning.then`, text.warning.then]] as [string, string][] : []),
    ]),
    ...guides.flatMap(({ id, en: text }): [string, string][] => [
        [`guide.${id}.title`, text.title], [`guide.${id}.summary`, text.summary],
        ...text.sections.flatMap(({ heading, paragraphs = [], steps = [] }, index): [string, string][] => [
            [`guide.${id}.${index}.heading`, heading], ...paragraphs.map((item, n): [string, string] => [`guide.${id}.${index}.paragraph.${n}`, item]), ...steps.map((item, n): [string, string] => [`guide.${id}.${index}.step.${n}`, item]),
        ]),
    ]),
];
writeFileSync("review/luganda.csv", "\uFEFF" + ["Name (do not change),English,Luganda,Note", ...rows.map(([name, text]) => `${cell(name)},${cell(text)},,${cell(note(name))}`)].join("\r\n") + "\r\n");
console.log(`review/ADVOCATE.md: ${checks.length} checks, ${guides.length} guides. review/luganda.csv: ${rows.length} texts.`);
