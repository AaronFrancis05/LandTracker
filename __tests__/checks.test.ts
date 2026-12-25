import { checks } from "@/content/checks";
import {
    applicableRules,
    daysBetween,
    displayStatus,
    fileResult,
    INTERESTS,
    interestsFor,
    isSearchLetterOld,
    isSettled,
    TENURES,
    type CheckAnswer,
    type LandType,
} from "@/lib/checks";
import matrix from "@/supabase/tests/check_matrix.json";

const pairs: LandType[] = TENURES.flatMap((tenure) => INTERESTS.map((interest) => ({ tenure, interest })));
const allOk = (land: LandType): CheckAnswer[] =>
    applicableRules(checks, land).map((rule) => ({ checkId: rule.id, status: "ok" }));
const name = (land: LandType) => `${land.tenure} / ${land.interest}`;

describe("which checks apply", () => {
    it.each(pairs.map((land) => [name(land), land] as const))("%s matches the shared table", (_, land) => {
        const expected = matrix.find((row) => row.tenure === land.tenure && row.interest === land.interest);
        expect({ settled: isSettled(land), checks: applicableRules(checks, land).map((rule) => rule.id).sort() }).toEqual({
            settled: expected?.settled,
            checks: expected?.checks,
        });
    });

    it("asks a kibanja buyer for the landlord's consent, and not for a survey", () => {
        const ids = applicableRules(checks, { tenure: "mailo", interest: "kibanja" }).map((rule) => rule.id);
        expect(ids).toContain("landlord_consent");
        expect(ids).toContain("registry_search");
        expect(ids).not.toContain("boundary_survey");
        expect(ids).not.toContain("clan_consent");
    });

    it("asks for the lease terms when the title is a leasehold title", () => {
        const ids = applicableRules(checks, { tenure: "leasehold", interest: "title" }).map((rule) => rule.id);
        expect(ids).toEqual(expect.arrayContaining(["title_match", "lease_terms"]));
    });

    it("asks for clan consent only on customary land", () => {
        const withClan = pairs.filter((land) => applicableRules(checks, land).some((rule) => rule.id === "clan_consent"));
        expect(withClan.every((land) => land.interest === "customary")).toBe(true);
    });
});

describe("the result", () => {
    it.each(pairs.map((land) => [name(land), land] as const))("%s: everything done", (_, land) => {
        const result = fileResult(checks, land, allOk(land));
        expect(result).toEqual(isSettled(land) ? { kind: "complete", warnings: [] } : { kind: "not_ready", left: [], typeSettled: false });
    });

    it.each(pairs.map((land) => [name(land), land] as const))("%s: one critical problem always stops", (_, land) => {
        for (const rule of applicableRules(checks, land).filter((r) => r.critical)) {
            const others = allOk(land).filter((answer) => answer.checkId !== rule.id);
            const problem: CheckAnswer = { checkId: rule.id, status: "problem" };
            expect(fileResult(checks, land, [...others, problem])).toEqual({ kind: "stop", problems: [rule.id] });
            expect(fileResult(checks, land, [problem])).toEqual({ kind: "stop", problems: [rule.id] });
        }
    });

    const land: LandType = { tenure: "customary", interest: "customary" };

    it("an empty file has every critical check left", () => {
        const critical = applicableRules(checks, land).filter((rule) => rule.critical).map((rule) => rule.id);
        expect(fileResult(checks, land, [])).toEqual({ kind: "not_ready", left: critical, typeSettled: true });
    });

    it.each([undefined, null, "", "   "])("not applicable with reason %p counts as not done", (reason) => {
        const answers = allOk(land).map((answer) =>
            answer.checkId === "family_consent" ? { ...answer, status: "not_applicable" as const, reason } : answer,
        );
        expect(fileResult(checks, land, answers)).toEqual({ kind: "not_ready", left: ["family_consent"], typeSettled: true });
    });

    it("not applicable with a reason counts as done", () => {
        const answers = allOk(land).map((answer) => ({ ...answer, status: "not_applicable" as const, reason: "Farm land" }));
        expect(fileResult(checks, land, answers)).toEqual({ kind: "complete", warnings: [] });
    });

    it("a warning does not stop the file, and is never lost", () => {
        const answers = allOk(land).map((answer) => (answer.checkId === "plot_size" ? { ...answer, status: "warning" as const } : answer));
        expect(fileResult(checks, land, answers)).toEqual({ kind: "complete", warnings: ["plot_size"] });
        const stopped = answers.map((answer) => (answer.checkId === "disputes" ? { ...answer, status: "problem" as const } : answer));
        expect(fileResult(checks, land, stopped)).toEqual({ kind: "stop", problems: ["disputes"] });
    });

    it("asks every buyer about citizenship, and stops when the answer is no", () => {
        expect(pairs.every((pair) => applicableRules(checks, pair).some((rule) => rule.id === "buyer_citizenship"))).toBe(true);
        const answers = allOk(land).map((answer) => (answer.checkId === "buyer_citizenship" ? { ...answer, status: "problem" as const } : answer));
        expect(fileResult(checks, land, answers)).toEqual({ kind: "stop", problems: ["buyer_citizenship"] });
    });

    it("a problem with a check that is not critical does not stop the file", () => {
        const rules = checks.map((check) => (check.id === "plot_size" ? { ...check, critical: false } : check));
        const answers = allOk(land).map((answer) => (answer.checkId === "plot_size" ? { ...answer, status: "problem" as const } : answer));
        expect(fileResult(rules, land, answers)).toEqual({ kind: "complete", warnings: [] });
    });

    it("ignores answers to checks that do not apply", () => {
        const answers = [...allOk(land), { checkId: "landlord_consent", status: "problem" as const }];
        expect(fileResult(checks, land, answers)).toEqual({ kind: "complete", warnings: [] });
    });
});

describe("proof", () => {
    it("OK without proof is only what we were told", () => {
        expect(displayStatus({ checkId: "occupants", status: "ok" }, false)).toBe("no_proof");
        expect(displayStatus({ checkId: "occupants", status: "ok" }, true)).toBe("ok");
    });
    it("a problem does not need proof", () => {
        expect(displayStatus({ checkId: "occupants", status: "problem" }, false)).toBe("problem");
    });
    it("no answer is to do", () => expect(displayStatus(undefined, true)).toBe("todo"));
});

describe("search letter age", () => {
    it("warns after 14 days, not on day 14", () => {
        expect(isSearchLetterOld("2026-12-01", "2026-12-15")).toBe(false);
        expect(isSearchLetterOld("2026-12-01", "2026-12-16")).toBe(true);
    });
    it("counts across a year end", () => expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3));
});

it("offers only things that can be sold on that type of land", () => {
    expect(interestsFor("customary")).toEqual(["customary", "unsure"]);
    expect(interestsFor("mailo")).not.toContain("customary");
});
