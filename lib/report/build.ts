import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { formatDate } from "@/lib/format";
import { checkName, numbersText, placeText, proofIds, resultText, summarize, type ResultLook } from "@/lib/landFile";
import type { CheckResult, LandDocument, LandFile, Relation } from "@/lib/store/types";

/** The frozen copy made by create_report() in the database. */
export interface ReportSnapshot {
    file: Omit<LandFile, "latitude" | "longitude" | "archived_at"> & { latitude?: number | null; longitude?: number | null };
    checks: Omit<CheckResult, "land_file_id" | "conflict">[];
    documents: Pick<LandDocument, "check_id" | "kind" | "sha256" | "issued_on" | "created_at">[];
    people: { name: string; relation: Relation; phone?: string | null }[];
}

export interface ReportView {
    title: string;
    madeOn: string;
    resultLook: ResultLook;
    resultTitle: string;
    resultBody: string;
    /** Always shown, whatever the result. */
    notice: string;
    facts: { label: string; value: string }[];
    sections: { status: DisplayStatus; title: string; items: { name: string; lines: string[] }[] }[];
    people: string[];
    who: string;
}

const SECTIONS: { status: DisplayStatus; title: Parameters<typeof t>[0] }[] = [
    { status: "problem", title: "report.sectionProblem" },
    { status: "warning", title: "report.sectionWarning" },
    { status: "todo", title: "report.sectionTodo" },
    { status: "no_proof", title: "report.sectionTold" },
    { status: "ok", title: "report.sectionOk" },
    { status: "not_applicable", title: "report.sectionNa" },
];

export function buildReport({ file, checks, documents, people }: ReportSnapshot, createdAt: string): ReportView {
    const { result, lines } = summarize(file, checks, proofIds(documents));
    const text = resultText(result);
    const saved = new Map(checks.map((row) => [row.check_id, row]));

    const describe = (checkId: string): string[] => {
        const row = saved.get(checkId);
        const proof = documents.filter((doc) => doc.check_id === checkId);
        const by = [
            row?.checked_by_name ? t("report.checkedBy", { name: row.checked_by_name }) : "",
            row?.checked_on ? t(row.checked_by_name ? "report.checkedOn" : "report.checkedOnly", { date: formatDate(row.checked_on) }) : "",
        ].filter(Boolean).join(" ");
        const letterDates = proof.flatMap((doc) => (doc.issued_on ? [t("check.letterDate", { date: formatDate(doc.issued_on) })] : []));
        return [
            row?.reason && row.status === "not_applicable" ? row.reason : "",
            row?.note ?? "",
            by,
            proof.length === 1 ? t("report.proofOne") : proof.length > 1 ? t("report.proofCount", { count: proof.length }) : "",
            ...letterDates,
        ].filter(Boolean);
    };

    const hasPin = file.latitude != null && file.longitude != null;
    return {
        title: file.title,
        madeOn: t("report.madeOn", { date: formatDate(createdAt) }),
        resultLook: text.look,
        resultTitle: text.title,
        resultBody: text.body,
        notice: t("app.notGuarantee"),
        facts: [
            { label: t("report.sold"), value: t(`interest.${file.interest}`) },
            { label: t("report.tenure"), value: t(`tenure.${file.tenure}`) },
            { label: t("report.place"), value: placeText(file) },
            { label: t("report.numbers"), value: numbersText(file) },
            { label: t("report.size"), value: file.size_m2 ? `${file.size_m2} m²` : "" },
            { label: t("report.pin"), value: hasPin ? `${file.latitude?.toFixed(5)}, ${file.longitude?.toFixed(5)}` : "" },
        ].filter((fact) => fact.value),
        sections: SECTIONS.map(({ status, title }) => ({
            status,
            title: t(title),
            items: lines
                .filter((line) => line.status === status)
                .map(({ check }) => ({ name: checkName(check.id), lines: describe(check.id) })),
        })).filter((section) => section.items.length > 0),
        people: people.map((person) =>
            [person.name, t(`relation.${person.relation}`), person.phone].filter(Boolean).join(" · "),
        ),
        who: t("report.who"),
    };
}
