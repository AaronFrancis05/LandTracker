import { checkById } from "@/content/checks";
import type { TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import type { Listing, ListingCheck } from "@/lib/market/types";

/** What the seller showed is never the buyer's own check, so the signs have other words here. */
export const shownWords: Record<DisplayStatus, { name: TextKey; body: TextKey }> = {
    todo: { name: "listing.open", body: "listing.todoSays" },
    ok: { name: "listing.done", body: "listing.okSays" },
    no_proof: { name: "listing.told", body: "listing.toldSays" },
    warning: { name: "listing.warning", body: "listing.warningSays" },
    problem: { name: "status.problem", body: "listing.problemSays" },
    not_applicable: { name: "listing.na", body: "listing.naSays" },
};
const statusOf = ({ status, has_proof }: ListingCheck): DisplayStatus => (status === "ok" && !has_proof ? "no_proof" : status);
/** What needs care first, then what is open, then the rest. */
const ORDER: DisplayStatus[] = ["problem", "warning", "todo", "no_proof", "ok", "not_applicable"];

export const shownBySeller = (listing: Listing) =>
    listing.checks
        // The reviewer's look at the ID is said on its own.
        .filter((check) => checkById.has(check.check_id) && (check.check_id !== "seller_identity" || !listing.identity_seen_on))
        .map((check) => ({ id: check.check_id, status: statusOf(check) }))
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
