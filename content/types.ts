import type { CheckRule } from "../lib/checks/types.ts";

export interface Source {
    title: string;
    url: string;
}

/** Legal content is labelled as a draft until an advocate has reviewed it. See lib/content.ts. */
export interface Reviewable {
    sources: Source[];
    /** The advocate's name, or null while this is a draft. */
    reviewedBy: string | null;
    /** YYYY-MM-DD, or null while this is a draft. */
    reviewedOn: string | null;
}

export interface CheckText {
    question: string;
    why: string;
    howTo: string[];
    whoToSee: string;
    /** Shown when the answer is "problem". */
    ifProblem: string;
    /** Only for checks where a smaller problem is a warning, not a reason to stop. */
    warning?: { when: string; then: string };
}

/** "disputed": there is a rule, but people disagree about its legal force. */
export type Basis = "law" | "practice" | "law_and_practice" | "disputed";

export interface CheckContent extends CheckRule, Reviewable {
    basis: Basis;
    en: CheckText;
    /** Add only text translated by a person. */
    lg?: CheckText;
}

export interface GuideText {
    title: string;
    summary: string;
    sections: { heading: string; paragraphs?: string[]; steps?: string[] }[];
}

export interface GuideContent extends Reviewable {
    id: string;
    link?: { label: string; url: string };
    en: GuideText;
    lg?: GuideText;
}

export const isReviewed = (item: Reviewable): boolean => Boolean(item.reviewedBy && item.reviewedOn);
