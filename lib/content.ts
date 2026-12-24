import { isReviewed, type Reviewable } from "@/content/types";

/**
 * Draft legal text is visible while developing, or when a test build asks for it.
 * The live app shows only what an advocate has reviewed.
 */
export const showDrafts = __DEV__ || process.env.EXPO_PUBLIC_SHOW_DRAFT_CONTENT === "true";

export const isVisible = (item: Reviewable) => showDrafts || isReviewed(item);
