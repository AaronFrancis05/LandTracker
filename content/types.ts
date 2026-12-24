import type { CheckRule } from "../lib/checks/types.ts";

export interface Source {
    title: string;
    url: string;
}

/** Legal content is hidden in the live app until an advocate has reviewed it. */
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
}

export interface CheckContent extends CheckRule, Reviewable {
    basis: "law" | "practice";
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
