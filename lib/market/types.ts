import type { CheckStatus, Interest, Tenure } from "@/lib/checks";
import type { Aerial } from "@/lib/market/outline";

export const PURPOSES = ["home", "farm", "business", "industry"] as const;
export type Purpose = (typeof PURPOSES)[number];
export type ListingStatus = "draft" | "in_review" | "live" | "paused" | "under_offer" | "sold" | "expired" | "removed";
export const REPORT_REASONS = ["not_owner", "disputed", "scam", "already_sold", "wrong_details", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** What the seller answered to "Has it been measured?" */
export type Measured = "plan" | "surveyor" | "not_yet";
export const LIVES_THERE = ["nobody", "tenant", "family"] as const;
export type LivesThere = (typeof LIVES_THERE)[number];
export const MUST_AGREE = ["spouse", "child", "family", "co_owner", "clan", "other"] as const;
export type MustAgreeRelation = (typeof MUST_AGREE)[number];

/** Somebody who must agree to the sale. They answer for themselves, with a link of their own. */
export interface MustAgree {
    id: string;
    name: string;
    relation: MustAgreeRelation;
    asked_at: string | null;
    answer: "yes" | "no" | null;
    answered_at: string | null;
    removed: boolean;
}

/** What a surveyor measured. It shows the size and the edges, never who owns the land. */
export interface SurveyFacts {
    surveyor_name: string;
    size_m2: number;
    corners: number;
    /** In metres, one after the other around the land. Empty when they were not given. */
    sides: number[];
    neighbours_there: number;
    neighbours_total: number;
    measured_on: string;
}

/** What the seller answered in the steps. Old listings have no answers. */
interface SellerAnswers {
    measured?: Measured | null;
    lives_there?: LivesThere | null;
}

export interface ListingCard {
    id: string;
    area_name: string;
    price_ugx: number;
    size_m2: number;
    purpose: Purpose;
    tenure: Tenure;
    interest: Interest;
    status: ListingStatus;
    approx_latitude: number | null;
    approx_longitude: number | null;
    reviewed_at: string | null;
    photo: string | null;
    /** Extra, from the seller. Not taken in the app. */
    aerial: Aerial | null;
}

export interface ListingCheck {
    check_id: string;
    status: CheckStatus;
    checked_on: string | null;
    has_proof: boolean;
}

export interface Listing extends ListingCard, SellerAnswers {
    survey?: SurveyFacts | null;
    /** A company that stands in for the seller. */
    helper_name?: string | null;
    description: string | null;
    reviewer_name: string | null;
    expires_at: string | null;
    is_mine: boolean;
    seller_kind: "person" | "organisation";
    organisation_name: string | null;
    photos: string[];
    identity_seen_on: string | null;
    platform_search_on: string | null;
    checks: ListingCheck[];
    commission_rate: number | null;
}

/** The seller's own row. */
export interface MyListing extends SellerAnswers {
    survey_request_id?: string | null;
    id: string;
    land_file_id: string;
    organisation_id: string | null;
    price_ugx: number;
    size_m2: number;
    purpose: Purpose;
    area_name: string;
    description: string | null;
    status: ListingStatus;
    status_reason: string | null;
    commission_rate: number | null;
    expires_at: string | null;
}

export interface Organisation {
    id: string;
    name: string;
    registration_no: string;
    status: "pending" | "approved" | "rejected";
}

export interface ListingReport {
    id: string;
    reason: ReportReason;
    detail: string | null;
    status: "open" | "upheld" | "dismissed";
    seller_reply: string | null;
    created_at: string;
    serious?: boolean;
}

export type DealStage = "talking" | "visiting" | "checking" | "agreed" | "completed" | "cancelled";

export interface EnquiryRow {
    id: string;
    listing_id: string;
    area_name: string;
    i_am: "buyer" | "seller";
    stage: DealStage | null;
    last_message: string | null;
    last_at: string;
}

export interface Enquiry {
    id: string;
    listing_id: string;
    area_name: string;
    listing_status: ListingStatus;
    price_ugx: number;
    i_am: "buyer" | "seller";
    blocked: boolean;
    blocked_by_me: boolean;
    my_phone: string | null;
    other_phone: string | null;
    place: { latitude: number | null; longitude: number | null } | null;
    buyer_file_id: string | null;
    stage: DealStage | null;
}

export interface Message {
    id: string;
    enquiry_id: string;
    sender_id: string;
    body: string;
    created_at: string;
    /** The company that wrote it for the seller. */
    helper_name?: string | null;
}

export interface Visit {
    id: string;
    enquiry_id: string;
    proposed_by: string;
    visit_at: string;
    status: "proposed" | "accepted" | "declined" | "cancelled";
    created_at: string;
}

export interface SellerProof {
    check_id: string;
    status: CheckStatus;
    checked_on: string | null;
    has_proof: boolean;
    documents: { path: string; mime_type: string; issued_on: string | null }[];
}

export interface ReviewRow {
    id: string;
    area_name: string;
    status: ListingStatus;
    status_reason: string | null;
    submitted_at: string | null;
    missing: string[];
    open_reports: number;
}

/** What a reviewer sees. It never holds the price or the commission. */
export interface Review extends SellerAnswers {
    survey?: SurveyFacts | null;
    must_agree?: MustAgree[];
    id: string;
    status: ListingStatus;
    status_reason: string | null;
    area_name: string;
    purpose: Purpose;
    size_m2: number;
    description: string | null;
    missing: string[];
    file: {
        tenure: Tenure; interest: Interest; district: string | null; county: string | null; subcounty: string | null; parish: string | null;
        village: string | null; block: string | null; plot: string | null; volume: string | null; folio: string | null;
        size_m2: number | null; latitude: number | null; longitude: number | null;
    };
    checks: { check_id: string; status: CheckStatus; note: string | null; reason: string | null; checked_by_name: string | null; checked_on: string | null }[];
    documents: { id: string; check_id: string | null; path: string; mime_type: string; issued_on: string | null; captured_in_app: boolean; metres_from_pin: number | null }[];
    people: { name: string; relation: string }[];
    organisation: Organisation | null;
    photos: string[];
    aerial: Aerial | null;
    seller_checks: { check_type: string; result: "ok" | "problem"; seen_on: string }[];
    id_files: string[];
    searches: { issued_on: string; matches: boolean; note: string | null }[];
    reports: ListingReport[];
}
