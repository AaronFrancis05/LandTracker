import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { checkOrder, checks } from "@/content/checks";
import { guides } from "@/content/guides";

const text = JSON.stringify([checks, guides]);

describe("content", () => {
    it("has the 20 checks from the handover, each listed once in the order", () => {
        expect(checks).toHaveLength(20);
        expect(new Set(checkOrder).size).toBe(20);
        expect(checks.map((check) => check.id)).toEqual(checkOrder);
    });

    it("gives a source for every check based on the law", () => {
        expect(checks.filter((check) => check.basis === "law" && check.sources.length === 0)).toEqual([]);
    });

    it("has both a reviewer and a date, or neither", () => {
        for (const item of [...checks, ...guides]) expect(Boolean(item.reviewedBy)).toBe(Boolean(item.reviewedOn));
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
