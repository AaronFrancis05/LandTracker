import { consent } from "@/content/consent";
import { isReviewed, type Reviewable } from "@/content/types";

/**
 * Aaron decided on 25 December 2026 to show the draft legal text, labelled as a draft, before an
 * advocate has reviewed it. Set this to false to hide everything that has no reviewer.
 */
const SHOW_DRAFTS: boolean = true;

export const isVisible = (item: Reviewable) => SHOW_DRAFTS || isReviewed(item);

/** Square brackets are facts only the company can supply, such as "[legal name]". Looks at every language. */
export const hasBlanks = ({ en, lg }: { en: unknown; lg?: unknown }) => /\[[^\]"]+\]/.test(JSON.stringify({ en, lg }));

/**
 * Nobody can open an account or agree while the sign-up text does not say who runs Ttaka, how to contact them
 * and who hosts the data. It opens by itself when the last blank in content/consent.ts is filled in.
 */
export const canAgree = isVisible(consent) && !hasBlanks(consent);
