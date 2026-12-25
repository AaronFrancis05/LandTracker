import { sources } from "./sources.ts";
import type { Reviewable } from "./types.ts";

/**
 * A draft. Square brackets are business decisions that nobody has made yet. An advocate must
 * finish the agreement, and nobody can send a listing until then: unreviewed text is hidden in
 * the live app. Change the version whenever the meaning changes.
 */
export const sellerTerms: Reviewable & { version: string; en: string[]; lg?: string[] } = {
    version: "draft-2",
    sources: [sources.landAct, sources.titlesAct, sources.contractsAct, sources.advocatesAct],
    reviewedBy: null,
    reviewedOn: null,
    en: [
        "Your right to sell. You own this land or right to land, or you have written authority to sell it. If the owner has died, you have the court document and the family's written consent.",
        "Consents. You will get every consent the law requires before you accept payment. This includes your spouse, co-owners, the registered owner of a kibanja, tenants with the right to a first offer, and the family or clan.",
        "Truth. What you have shown is true and complete. You will tell us within [2] days if anything changes. This includes a dispute, loan, caveat or other sale.",
        "What buyers see. Buyers see your answers, photos, price, size and general area. A buyer whose visit you accept also sees the exact place and your papers. Buyers never see your ID in the app. A buyer may ask to see it when you meet.",
        "Your ID. We check your ID and keep a record of it. We may have to keep it for at least ten years after our dealings end, and give it to the authorities when the law requires.",
        "Review. A person reviews your listing. We may send it back, pause it or remove it. We will tell you why in writing unless the law stops us.",
        "What our review means. A listing on Ttaka is not a promise that the land is safe or that you own it. You may not tell buyers that it is.",
        "Deposits. You will not ask for or accept a deposit before the buyer's checks are done.",
        "Payment for the land. The buyer pays you outside Ttaka. We never hold the price of the land.",
        "Commission. You pay us [rate]% of the final price, or [fixed amount], including any tax. It is due within [14] days after [the transfer is registered / the agreement is signed]. Nothing is due if the sale does not happen.",
        "Refunds. If the sale is cancelled by a court or fails because of a legal problem with the land, we refund the commission within [30] days, unless [exception].",
        "Sale agreement. We do not write sale agreements. You and the buyer should each use your own advocate.",
        "Complaints. Write to [contact]. We reply within [7] days and decide within [21] days.",
        "Appeals. If we remove your listing, you may appeal within [14] days. Someone who did not make the first decision will look at it and reply within [14] days.",
        "Ending this agreement. You can remove your listing at any time. Commission is still due if you sell to a buyer we introduced within [6] months.",
        "Law. The law of Uganda applies. Disputes go first to [mediation], then to the courts of Uganda.",
    ],
};
