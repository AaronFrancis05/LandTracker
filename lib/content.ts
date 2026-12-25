import { isReviewed, type Reviewable } from "@/content/types";

/**
 * Aaron decided on 25 December 2026 to show the draft legal text, labelled as a draft, before an
 * advocate has reviewed it. Set this to false to hide everything that has no reviewer.
 */
const SHOW_DRAFTS: boolean = true;

export const isVisible = (item: Reviewable) => SHOW_DRAFTS || isReviewed(item);
