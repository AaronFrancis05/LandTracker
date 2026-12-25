/**
 * No verified deal, no commission. The deal goes in; the status and the reason come out.
 * Used by the settle-deal server function. No screen and no person may set these by hand.
 */
export type CommissionStatus = "not_due" | "due" | "invoiced" | "paid" | "refunded" | "sent_to_fund";

export type CommissionReason =
    | "switched_off"
    | "no_agreement"
    | "not_reviewed"
    | "not_finished"
    | "no_completion_proof"
    | "open_report"
    | "seller_had_no_right"
    | "checks_not_complete"
    | "all_conditions_met";

export interface DealFacts {
    /** The server setting COMMISSION_ENABLED. */
    enabled: boolean;
    /** The rate the seller agreed to before the listing went live. Null when none was agreed. */
    rate: number | null;
    stage: "talking" | "visiting" | "checking" | "agreed" | "completed" | "cancelled";
    salePriceUgx: number | null;
    listingReviewed: boolean;
    hasCompletionProof: boolean;
    openSeriousReport: boolean;
    /** A report that the seller had no right to sell was upheld, so our review missed it. */
    sellerHadNoRight: boolean;
    /** From the buyer's own land file. The seller's proof never counts. */
    buyerResult: "complete" | "not_ready" | "stop";
    currentStatus: CommissionStatus | null;
}

export interface CommissionDecision {
    status: CommissionStatus;
    reason: CommissionReason;
    amountUgx: number;
}

export function commissionFor(deal: DealFacts): CommissionDecision {
    const nothing = (reason: CommissionReason): CommissionDecision => ({ status: "not_due", reason, amountUgx: 0 });
    const amountUgx = Math.round((deal.salePriceUgx ?? 0) * (deal.rate ?? 0));

    // Money already taken goes back in full, even if commission has since been switched off.
    if (deal.sellerHadNoRight) {
        return deal.currentStatus === "paid" || deal.currentStatus === "refunded"
            ? { status: "refunded", reason: "seller_had_no_right", amountUgx }
            : nothing("seller_had_no_right");
    }
    if (!deal.enabled) return nothing("switched_off");
    if (deal.rate === null) return nothing("no_agreement");
    if (!deal.listingReviewed) return nothing("not_reviewed");
    if (deal.stage !== "completed" || deal.salePriceUgx === null) return nothing("not_finished");
    if (!deal.hasCompletionProof) return nothing("no_completion_proof");
    if (deal.openSeriousReport) return nothing("open_report");
    // The same amount is charged, but LandTracker does not keep it. Skipping checks must never be cheaper.
    if (deal.buyerResult !== "complete") return { status: "sent_to_fund", reason: "checks_not_complete", amountUgx };
    return { status: "due", reason: "all_conditions_met", amountUgx };
}

/** Once decided, only one thing changes a commission: the seller had no right to sell. */
export function isSettled(status: CommissionStatus | null, decision: CommissionDecision): boolean {
    return status !== null && status !== "not_due" && decision.reason !== "seller_had_no_right";
}
