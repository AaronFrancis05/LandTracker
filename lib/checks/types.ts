export const TENURES = ["mailo", "freehold", "leasehold", "customary", "unsure"] as const;
export const INTERESTS = ["title", "kibanja", "lease", "customary", "unsure"] as const;
/** "warning" is a smaller problem that should not stop a buyer. Only checks with a warning text offer it. */
export const STATUSES = ["todo", "ok", "warning", "problem", "not_applicable"] as const;

export type Tenure = (typeof TENURES)[number];
export type Interest = (typeof INTERESTS)[number];
export type CheckStatus = (typeof STATUSES)[number];
export type CheckGroup = "all" | "title" | "lease" | "kibanja" | "customary";

/** The part of a check that decides results. The wording lives in content/checks. */
export interface CheckRule {
    id: string;
    appliesTo: CheckGroup[];
    critical: boolean;
    /** A seller must prove this one before a listing can go live. */
    seller: boolean;
    version: number;
}

export interface CheckAnswer {
    checkId: string;
    status: CheckStatus;
    reason?: string | null;
}

export interface LandType {
    tenure: Tenure;
    interest: Interest;
}

export type FileResult =
    | { kind: "stop"; problems: string[] }
    | { kind: "not_ready"; left: string[]; typeSettled: boolean }
    | { kind: "complete"; warnings: string[] };
