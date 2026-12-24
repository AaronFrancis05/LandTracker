// Works out the commission for one sale. The facts come from the database and the answer from lib/commission.
// Nobody can send a status, an amount or a result: the only input is which enquiry to look at.
import { createClient } from "npm:@supabase/supabase-js@2";
import { commissionFor, isSettled, type CommissionStatus } from "../../../lib/commission/index.ts";

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return reply(405, { error: "Use POST" });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
        auth: { persistSession: false },
    });
    const token = request.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
    const user = (await admin.auth.getUser(token)).data.user;
    if (!user) return reply(401, { error: "Not signed in" });

    const { enquiry_id: enquiryId } = await request.json().catch(() => ({}));
    if (typeof enquiryId !== "string") return reply(400, { error: "enquiry_id is needed" });
    const { data: facts, error } = await admin.rpc("deal_facts", { p_enquiry_id: enquiryId });
    if (error || !facts || ![facts.buyer_id, facts.seller_id].includes(user.id)) return reply(404, { error: "Sale not found" });

    const current = facts.current_status as CommissionStatus | null;
    const decision = commissionFor({
        enabled: facts.enabled,
        rate: facts.rate,
        stage: facts.stage,
        salePriceUgx: facts.sale_price_ugx,
        listingReviewed: facts.listing_reviewed,
        hasCompletionProof: facts.has_completion_proof,
        openSeriousReport: facts.open_serious_report,
        sellerHadNoRight: facts.seller_had_no_right,
        buyerResult: facts.buyer_result,
        currentStatus: current,
    });
    if (decision.reason !== "switched_off" && !isSettled(current, decision)) {
        const saved = await admin.from("commissions").upsert(
            {
                deal_id: facts.deal_id,
                rate: facts.rate ?? 0,
                amount_ugx: decision.amountUgx,
                status: decision.status,
                reason: decision.reason,
                checks_snapshot: { result: facts.buyer_result, checks: facts.checks },
                decided_at: new Date().toISOString(),
            },
            { onConflict: "deal_id" },
        );
        if (saved.error) return reply(500, { error: "Could not be saved. Please try again." });
    }
    // Only the seller pays, so only the seller is told the amount.
    return reply(200, user.id === facts.seller_id ? decision : { ok: true });
});
