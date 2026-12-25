import { checks } from "@/content/checks";
import { applicableRules, type CheckStatus } from "@/lib/checks";
import { buildReport, type ReportSnapshot } from "@/lib/report/build";
import { escapeHtml, reportHtml } from "@/lib/report/html";

const land = { tenure: "mailo", interest: "kibanja" } as const;
const answer = (check_id: string, status: CheckStatus, note: string | null = null) => ({
    check_id, status, note, reason: null, checked_by_name: "Sarah", checked_on: "2026-12-20", rule_version: 1, version: 1,
});
const snapshot = (answers: ReportSnapshot["checks"], documents: ReportSnapshot["documents"] = []): ReportSnapshot => ({
    file: {
        id: "f1", title: "Plot at Seeta", ...land, district: "Mukono", county: null, subcounty: null, parish: null, village: "Seeta",
        block: "12", plot: null, volume: null, folio: null, size_m2: 450, content_version: 1, created_at: "2026-12-01T09:00:00Z",
    },
    checks: answers, documents, people: [{ name: "Okello", relation: "seller" }],
});
const NOTICE = "This is not a guarantee of ownership. Ask an advocate before you pay.";
const everything = applicableRules(checks, land).map((check) => answer(check.id, "ok"));
const build = (data: ReportSnapshot) => buildReport(data, "2026-12-24T09:00:00Z");

it("says stop when one critical check failed, even if the rest are fine", () => {
    const view = build(snapshot(everything.map((row) => (row.check_id === "landlord_consent" ? answer("landlord_consent", "problem") : row))));
    expect(view.resultTitle).toBe("Stop: problem found");
    expect(view.sections[0]).toMatchObject({ status: "problem", items: [{ name: "Landlord's written consent" }] });
});

it.each([
    ["nothing checked", snapshot([])],
    ["everything checked", snapshot(everything)],
])("always says it is not a guarantee: %s", (_name, data) => {
    const view = build(data);
    expect(view.notice).toBe(NOTICE);
    expect(escapeHtml(NOTICE)).toBe(NOTICE);
    expect(reportHtml(view)).toContain(NOTICE);
});

it("never calls the land safe, verified or genuine", () => {
    expect(reportHtml(build(snapshot(everything)))).not.toMatch(/\b(safe|verified|genuine|guaranteed)\b/i);
});

it("lists every check that applies, exactly once", () => {
    const names = build(snapshot(everything.slice(0, 3))).sections.flatMap((section) => section.items.map((item) => item.name));
    expect(names).toHaveLength(applicableRules(checks, land).length);
    expect(new Set(names).size).toBe(names.length);
});

it("separates what has proof from what was only told", () => {
    const proof = [{ check_id: "seller_identity", kind: "photo" as const, sha256: "x", issued_on: null, created_at: "2026-12-20T09:00:00Z" }];
    const view = build(snapshot([answer("seller_identity", "ok"), answer("occupants", "ok")], proof));
    const names = (status: string) => view.sections.find((section) => section.status === status)?.items.map((item) => item.name);
    expect(names("ok")).toEqual(["Seller's ID"]);
    expect(names("no_proof")).toEqual(["People on the land"]);
});

it("shows the location only when it was included", () => {
    const labels = (data: ReportSnapshot) => build(data).facts.map((fact) => fact.label).join();
    const hidden = snapshot([]);
    expect(labels(hidden)).not.toContain("location");
    expect(labels({ ...hidden, file: { ...hidden.file, latitude: 0.35, longitude: 32.7 } })).toContain("not a survey");
});

it("cannot be used to run code from something a user typed", () => {
    const attack = '<img src=x onerror="alert(1)">';
    const data = snapshot([answer("occupants", "ok", attack)]);
    const html = reportHtml(build({ ...data, file: { ...data.file, title: attack } }));
    expect(html).not.toContain("<img");
});
