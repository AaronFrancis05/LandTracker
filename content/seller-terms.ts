import type { Reviewable } from "./types.ts";

/**
 * A draft. An advocate must write the real agreement, and nobody can send a listing until then:
 * unreviewed text is hidden in the live app. Change the version whenever the meaning changes.
 */
export const sellerTerms: Reviewable & { version: string; en: string[]; lg?: string[] } = {
    version: "draft-1",
    sources: [],
    reviewedBy: null,
    reviewedOn: null,
    en: [
        "You own this land, or you have written authority to sell it.",
        "What you have shown is true, and you will tell us at once if anything changes.",
        "Buyers can see your answers, your photos, the price, the size and the general area.",
        "A buyer whose visit you accept can also see the exact place and your papers. Buyers never see your ID.",
        "A person reviews your listing. We may send it back, pause it or remove it, and we will tell you why.",
        "You will not ask for a deposit before the buyer's checks are done.",
        "The buyer pays you outside LandTracker. We never hold the price of the land.",
    ],
};
