import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { checkOrder, checks } from "@/content/checks";
import { consent } from "@/content/consent";
import { guides } from "@/content/guides";
import { peopleNotice } from "@/content/people-notice";
import { sellerTerms } from "@/content/seller-terms";
import { isReviewed } from "@/content/types";
import { canAgree, hasBlanks } from "@/lib/content";

const text = JSON.stringify([checks, guides]);

const legal = [...checks, ...guides, consent, peopleNotice, sellerTerms];

describe("content", () => {
    it("has the 20 checks from the handover and the citizenship check, each listed once in the order", () => {
        expect(checks).toHaveLength(21);
        expect(new Set(checkOrder).size).toBe(21);
        expect(checks.map((check) => check.id)).toEqual(checkOrder);
    });

    it("gives a source for every check based on the law", () => {
        expect(checks.filter((check) => check.basis !== "practice" && check.sources.length === 0)).toEqual([]);
    });

    it("has both a reviewer and a date, or neither", () => {
        for (const item of legal) expect(Boolean(item.reviewedBy)).toBe(Boolean(item.reviewedOn));
    });

    it("has no blanks left in anything an advocate has reviewed", () => {
        for (const item of legal.filter(isReviewed)) expect(hasBlanks(item)).toBe(false);
    });

    it("finds a blank in either language", () => {
        expect(hasBlanks({ en: { points: ["Run by [legal name]."] } })).toBe(true);
        expect(hasBlanks({ en: ["Run by a company."], lg: ["[erinnya]"] })).toBe(true);
        expect(hasBlanks({ en: { points: ["Run by a company."], agree: ["I agree."] } })).toBe(false);
    });

    it("lets nobody agree to the sign-up text while it has blanks", () => {
        if (hasBlanks(consent)) expect(canAgree).toBe(false);
    });

    it("explains a warning only on checks that can also stop a buyer", () => {
        const withWarning = checks.filter((check) => check.en.warning);
        expect(withWarning.map((check) => check.id).sort()).toEqual(["ground_rent", "neighbours", "plot_size", "title_match"]);
        expect(withWarning.every((check) => check.critical)).toBe(true);
    });

    it("never promises that land is safe, verified or genuine", () => {
        expect(text).not.toMatch(/\b(is|are) (safe|verified|genuine|guaranteed)\b|100%/i);
    });

    it("matches the latest check_rules migration", () => {
        const folder = join(__dirname, "../supabase/migrations");
        const latest = readdirSync(folder).filter((file) => file.endsWith("_check_rules.sql")).sort().at(-1) ?? "";
        const sql = readFileSync(join(folder, latest), "utf8");
        for (const check of checks) {
            const groups = check.appliesTo.map((group) => `'${group}'`).join(", ");
            expect(sql).toContain(`('${check.id}', array[${groups}], ${check.critical}, ${check.seller}, ${check.version})`);
        }
    });
});
