import { commissionFor, isSettled, type DealFacts } from "@/lib/commission";

const complete: DealFacts = {
    enabled: true,
    rate: 0.02,
    stage: "completed",
    salePriceUgx: 48_000_000,
    listingReviewed: true,
    hasCompletionProof: true,
    openSeriousReport: false,
    sellerHadNoRight: false,
    buyerResult: "complete",
    currentStatus: null,
};
const decide = (change: Partial<DealFacts>) => commissionFor({ ...complete, ...change });

it("is due when everything is complete", () => {
    expect(decide({})).toEqual({ status: "due", reason: "all_conditions_met", amountUgx: 960_000 });
});

it.each<[string, Partial<DealFacts>, string]>([
    ["a serious report is open", { openSeriousReport: true }, "open_report"],
    ["there is no completion proof", { hasCompletionProof: false }, "no_completion_proof"],
    ["the sale is not finished", { stage: "agreed" }, "not_finished"],
    ["the listing was not reviewed", { listingReviewed: false }, "not_reviewed"],
    ["the seller did not agree to a rate", { rate: null }, "no_agreement"],
    ["commission is switched off", { enabled: false }, "switched_off"],
    ["the seller had no right to sell", { sellerHadNoRight: true }, "seller_had_no_right"],
])("earns nothing when %s", (_name, change, reason) => {
    expect(decide(change)).toEqual({ status: "not_due", reason, amountUgx: 0 });
});

it.each(["stop", "not_ready"] as const)("LandTracker keeps nothing when the buyer's checks say %s", (buyerResult) => {
    expect(decide({ buyerResult })).toEqual({ status: "sent_to_fund", reason: "checks_not_complete", amountUgx: 960_000 });
});

it("skipping checks never costs the seller less", () => {
    expect(decide({ buyerResult: "not_ready" }).amountUgx).toBe(decide({}).amountUgx);
});

it("refunds in full when our review missed something, even after commission is switched off", () => {
    const refund = { status: "refunded", reason: "seller_had_no_right", amountUgx: 960_000 };
    expect(decide({ sellerHadNoRight: true, currentStatus: "paid" })).toEqual(refund);
    expect(decide({ sellerHadNoRight: true, currentStatus: "paid", enabled: false })).toEqual(refund);
});

it("never changes an invoice, except when the seller had no right to sell", () => {
    expect(isSettled("invoiced", decide({ buyerResult: "stop" }))).toBe(true);
    expect(isSettled("paid", decide({ sellerHadNoRight: true, currentStatus: "paid" }))).toBe(false);
    expect(isSettled("invoiced", decide({ sellerHadNoRight: true, currentStatus: "invoiced" }))).toBe(false);
    expect(isSettled("not_due", decide({}))).toBe(false);
});
