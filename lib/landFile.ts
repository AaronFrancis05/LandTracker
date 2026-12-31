import { randomUUID } from "expo-crypto";

import { CONTENT_VERSION, checks } from "@/content/checks";
import type { CheckContent } from "@/content/types";
import { t, type TextKey } from "@/i18n";
import {
    applicableRules,
    displayStatus,
    fileResult,
    type CheckAnswer,
    type DisplayStatus,
    type FileResult,
    type LandType,
} from "@/lib/checks";

import type { CheckResult, LandFile } from "./store/types";

export const newId = () => randomUUID();

export const emptyFile = (): LandFile => ({
    id: newId(), title: "", tenure: "unsure", interest: "unsure", district: null, county: null, subcounty: null, parish: null,
    village: null, block: null, plot: null, volume: null, folio: null, size_m2: null, latitude: null, longitude: null,
    content_version: CONTENT_VERSION, created_at: new Date().toISOString(), archived_at: null,
});

export const checkName = (id: string) => t(`check.${id}` as TextKey);

type SavedAnswer = Pick<CheckResult, "check_id" | "status" | "reason">;

const toAnswer = (row: SavedAnswer): CheckAnswer => ({ checkId: row.check_id, status: row.status, reason: row.reason });

export interface CheckLine {
    check: CheckContent;
    status: DisplayStatus;
}

export interface FileSummary {
    result: FileResult;
    lines: CheckLine[];
    counts: { ok: number; noProof: number; warning: number; problem: number; todo: number };
    /** The first critical check still to do, or null. */
    next: CheckLine | null;
}

/** Everything the screens and the report need to know about a file. The rules are in lib/checks. */
export function summarize(land: LandType, saved: SavedAnswer[], proofFor: ReadonlySet<string>): FileSummary {
    const answers = saved.map(toAnswer);
    const byId = new Map(answers.map((answer) => [answer.checkId, answer]));
    const lines = applicableRules(checks, land).map((check) => ({
        check,
        status: displayStatus(byId.get(check.id), proofFor.has(check.id)),
    }));
    const count = (...statuses: DisplayStatus[]) => lines.filter((line) => statuses.includes(line.status)).length;
    return {
        result: fileResult(checks, land, answers),
        lines,
        counts: { ok: count("ok", "not_applicable"), noProof: count("no_proof"), warning: count("warning"), problem: count("problem"), todo: count("todo") },
        next: lines.find((line) => line.status === "todo" && line.check.critical) ?? null,
    };
}

export const proofIds = (documents: { check_id: string | null }[]) =>
    new Set(documents.flatMap((doc) => (doc.check_id ? [doc.check_id] : [])));

/** How a result is shown. "careful" is complete, with warnings to act on. */
export type ResultLook = FileResult["kind"] | "careful";

export function resultText(result: FileResult): { look: ResultLook; title: string; body: string } {
    if (result.kind === "stop") return { look: "stop", title: t("result.stop"), body: t("result.stopBody") };
    if (result.kind === "complete") {
        return result.warnings.length > 0
            ? { look: "careful", title: t("result.careful"), body: t("result.carefulBody") }
            : { look: "complete", title: t("result.complete"), body: t("app.notGuarantee") };
    }
    const count = result.left.length;
    const title =
        count === 0 ? t("result.notReadyType") : count === 1 ? t("result.notReadyOne") : t("result.notReady", { count });
    return { look: "not_ready", title, body: t("result.notReadyBody") };
}

type PlaceParts = Partial<Pick<LandFile, "village" | "parish" | "subcounty" | "county" | "district">>;
export const placeText = (file: PlaceParts) =>
    [file.village, file.parish, file.subcounty, file.county, file.district].filter(Boolean).join(", ");
/** The smallest place and the district, for a list or a title. */
export const shortPlace = (file: PlaceParts) => [...new Set([file.village || file.parish || file.subcounty || file.county, file.district])].filter(Boolean).join(", ");

type NumberParts = Partial<Pick<LandFile, "block" | "plot" | "volume" | "folio">>;
export const numbersText = (file: NumberParts) =>
    (["block", "plot", "volume", "folio"] as const)
        .flatMap((part) => (file[part] ? [`${t(`file.${part}`)} ${file[part]}`] : []))
        .join(", ");

/** "Kibanja on mailo land" */
export function describeLand({ interest, tenure }: LandType): string {
    if (interest === "unsure" && tenure === "unsure") return t("file.landUnknown");
    if (interest === "customary" || tenure === "unsure") return t(`interest.${interest}`);
    return t("file.onLand", { interest: t(`interest.${interest}`), tenure: t(`tenure.${tenure}`).toLowerCase() });
}
