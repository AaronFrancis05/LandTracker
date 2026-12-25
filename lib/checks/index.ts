import type { CheckAnswer, CheckGroup, CheckRule, CheckStatus, FileResult, Interest, LandType, Tenure } from "./types.ts";

export * from "./types.ts";

export const SEARCH_LETTER_WARN_DAYS = 14;

/** Mirrored by private.check_groups() in the database. */
export function groupsFor({ tenure, interest }: LandType): CheckGroup[] {
    if (interest === "unsure") return ["all"];
    if (interest === "title" && tenure === "leasehold") return ["all", "title", "lease"];
    return ["all", interest];
}

/** What is being sold must be known, and must be possible for that type of ownership. */
export function isSettled({ tenure, interest }: LandType): boolean {
    if (interest === "unsure" || tenure === "unsure") return false;
    return (interest === "customary") === (tenure === "customary");
}

export function applicableRules<R extends CheckRule>(rules: readonly R[], land: LandType): R[] {
    const groups = groupsFor(land);
    return rules.filter((rule) => rule.appliesTo.some((group) => groups.includes(group)));
}

/** "Not applicable" without a reason counts as not done. */
export function effectiveStatus(answer: CheckAnswer | undefined): CheckStatus {
    if (!answer) return "todo";
    if (answer.status === "not_applicable" && !answer.reason?.trim()) return "todo";
    return answer.status;
}

export function fileResult(rules: readonly CheckRule[], land: LandType, answers: readonly CheckAnswer[]): FileResult {
    const byId = new Map(answers.map((answer) => [answer.checkId, answer]));
    const applicable = applicableRules(rules, land);
    const critical = applicable.filter((rule) => rule.critical);
    const withStatus = (status: CheckStatus, among = critical) =>
        among.filter((rule) => effectiveStatus(byId.get(rule.id)) === status).map((rule) => rule.id);

    const problems = withStatus("problem");
    if (problems.length > 0) return { kind: "stop", problems };

    const left = withStatus("todo");
    const typeSettled = isSettled(land);
    if (left.length > 0 || !typeSettled) return { kind: "not_ready", left, typeSettled };

    return { kind: "complete", warnings: withStatus("warning", applicable) };
}

export type DisplayStatus = CheckStatus | "no_proof";

/** "OK" without a photo or document is only what somebody told us. */
export function displayStatus(answer: CheckAnswer | undefined, hasProof: boolean): DisplayStatus {
    const status = effectiveStatus(answer);
    return status === "ok" && !hasProof ? "no_proof" : status;
}

const DAY_MS = 86_400_000;

/** Whole days between two YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function isSearchLetterOld(issuedOn: string, today: string): boolean {
    return daysBetween(issuedOn, today) > SEARCH_LETTER_WARN_DAYS;
}

/** Interests that can exist on each type of ownership, for the "what is being sold" question. */
export function interestsFor(tenure: Tenure): Interest[] {
    if (tenure === "customary") return ["customary", "unsure"];
    if (tenure === "unsure") return ["title", "kibanja", "lease", "customary", "unsure"];
    return ["title", "kibanja", "lease", "unsure"];
}
