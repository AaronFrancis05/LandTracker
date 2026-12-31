import type { DisplayStatus } from "@/lib/checks";
import { atKampala, kampalaDate, kampalaTime } from "@/lib/helpers/kampala";
import { beforeMoney, certificateNote, compareVisits, moneyResult, nextAfter, photoPlace, taskSteps, twoVisits } from "@/lib/helpers/rules";
import type { SentVisit } from "@/lib/helpers/types";

const visit = (part: Partial<SentVisit> = {}): SentVisit => ({
    id: "v", grant_id: "a", helper_name: "Opio", helper_kind: "person", relation: "family", knows_seller: "no", visit_at: "2027-01-04T07:00:00Z", asks: ["corners"], extra: null,
    opened_at: null, sent_at: "2027-01-04T10:00:00Z", expires_at: "2027-01-11T07:00:00Z", taken: true, taken_by: null, photos: [],
    lives_there: "nobody", road: "car", size_m2: 400, seller_is: "owner", neighbours: [], other_buyer: null, lc1_met: true, lc1_words: null, extra_answer: null,
    ...part,
});

describe("comparing two visits", () => {
    it("says stop when they did not see the same seller", () => {
        expect(compareVisits(visit(), visit({ seller_is: "relative" }))).toMatchObject({ seller: "different", stop: true });
    });
    it("does not call something the same when one of them was not sure or did not answer", () => {
        const answer = compareVisits(visit({ seller_is: "not_sure", size_m2: null }), visit());
        expect(answer).toMatchObject({ seller: "unknown", size: "unknown", stop: false });
    });
    it("lets two people measure a little differently", () => {
        expect(compareVisits(visit(), visit({ size_m2: 380 })).size).toBe("same");
        expect(compareVisits(visit(), visit({ size_m2: 300 })).size).toBe("different");
    });
    it("never compares a person with themselves", () => {
        expect(twoVisits([visit(), visit({ id: "w", sent_at: "2027-01-05T10:00:00Z" })])).toBeNull();
        expect(twoVisits([visit(), visit({ id: "w", grant_id: "b" })])).not.toBeNull();
    });
});

describe("before any money", () => {
    const good = new Map<string, DisplayStatus>(["registry_search", "seller_identity", "authority_to_sell", "title_match", "neighbours", "disputes", "written_agreement"].map((id) => [id, "ok"]));
    const people = [visit(), visit({ id: "w", grant_id: "b" })];
    const work = [
        { kind: "surveyor", status: "done", outcome: null, size_m2: 405 },
        { kind: "advocate", status: "done", outcome: "no_problem_seen", size_m2: null },
    ] as const;

    it("has nothing when nobody has done anything", () => {
        expect(moneyResult(beforeMoney({ visits: [], requests: [], checks: new Map() }))).toEqual({ kind: "wait", open: 7 });
    });
    it("counts every step that has proof", () => {
        expect(moneyResult(beforeMoney({ visits: people, requests: work, checks: good }))).toEqual({ kind: "answered", open: 0 });
    });
    it("does not count an answer without proof", () => {
        const steps = beforeMoney({ visits: people, requests: work, checks: new Map(good).set("registry_search", "no_proof") });
        expect(steps.search).toBe("open");
    });
    it("stops for one problem, whatever else is done", () => {
        const checks = new Map(good).set("title_match", "problem");
        expect(moneyResult(beforeMoney({ visits: people, requests: work, checks })).kind).toBe("stop");
        expect(beforeMoney({ visits: [visit(), visit({ grant_id: "b", seller_is: "agent" })], requests: work, checks: good }).two_visits).toBe("problem");
    });
    it("stops when one advocate saw a problem and another did not", () => {
        const requests = [...work, { kind: "advocate", status: "done", outcome: "problem", size_m2: null } as const];
        expect(beforeMoney({ visits: people, requests, checks: good }).advocate).toBe("problem");
    });
    it("leaves out a check that does not fit this land", () => {
        const checks = new Map(good);
        checks.delete("title_match");
        expect(beforeMoney({ visits: people, requests: work, checks }).owner).toBe("done");
    });
});

it("finds the next step after the sale", () => {
    expect(nextAfter(new Set())).toBe("agreement");
    expect(nextAfter(new Set(["agreement", "receipt"]))).toBe("stamp_duty");
    expect(nextAfter(new Set(["agreement", "receipt", "stamp_duty", "land_office", "title", "search"]))).toBeNull();
});

describe("certificates", () => {
    const pro = (years: number[]) => ({ kind: "surveyor" as const, year: 2026, papers: years.map((year) => ({ id: String(year), kind: "certificate" as const, year, seen_on: null })) });
    it("asks for the next one from November", () => {
        expect(certificateNote(pro([2026]), "2026-10-31")).toEqual({ is: "fine" });
        expect(certificateNote(pro([2026]), "2026-11-01")).toEqual({ is: "soon", year: 2027 });
        expect(certificateNote(pro([2026, 2027]), "2026-12-31")).toEqual({ is: "fine" });
    });
    it("says when the one for this year is not there", () => {
        expect(certificateNote(pro([2025]), "2026-03-01")).toEqual({ is: "missing", year: 2026 });
    });
});

describe("a visit for somebody far away", () => {
    const empty = { asks: ["corners", "neighbours"] as const, extra: null, photos: [], lives_there: null, road: null, size_m2: null, seller_is: null, neighbours: [], other_buyer: null, lc1_met: null, lc1_words: null, extra_answer: null };
    it("asks only what was asked, and always the size and the seller", () => {
        expect(taskSteps({ ...empty, asks: [...empty.asks] })).toEqual([
            { step: "corners", done: false }, { step: "neighbours", done: false }, { step: "size", done: false }, { step: "seller", done: false },
        ]);
    });
    it("needs four corners and two neighbours", () => {
        const photos = ["1", "2", "3", "4"].map((id) => ({ id, kind: "corner" as const }));
        const steps = taskSteps({ ...empty, asks: [...empty.asks], photos, neighbours: [{ side: "north", words: "Theirs since 1998" }] });
        expect(steps[0]).toEqual({ step: "corners", done: true });
        expect(steps[1]).toEqual({ step: "neighbours", done: false });
    });
    it("says photos were taken at the plot only when every one was", () => {
        const photo = (metres: number | null) => ({ id: "p", kind: "corner" as const, path: "p", taken_at: "2027-01-04T07:00:00Z", metres });
        expect(photoPlace([])).toBe("none");
        expect(photoPlace([photo(10), photo(40)])).toBe("at_plot");
        expect(photoPlace([photo(10), photo(null)])).toBe("no_place");
        expect(photoPlace([photo(null), photo(900)])).toBe("far");
    });
});

describe("the time in Kampala", () => {
    it("is three hours ahead of world time, wherever the phone is", () => {
        expect(kampalaTime("2027-01-02T07:00:00Z")).toBe("10:00");
        expect(kampalaDate("2027-01-02T22:30:00Z")).toBe("3 Jan 2027");
        expect(atKampala("2027-01-02", "10:00")?.toISOString()).toBe("2027-01-02T07:00:00.000Z");
        expect(atKampala("2027-01-02", "")).toBeNull();
    });
});
