import type { SurveyFacts } from "@/lib/market/types";

/** Row shapes match what the database functions give back. */
export const PRO_KINDS = ["surveyor", "company", "advocate"] as const;
export type ProKind = (typeof PRO_KINDS)[number];
export const WORKS = {
    surveyor: ["measure", "corners", "divide", "title_help"],
    company: ["sell", "visit"],
    advocate: ["read_papers", "agreement", "attorney"],
} as const satisfies Record<ProKind, readonly string[]>;
export type Work = (typeof WORKS)[ProKind][number];
export const WANTED = ["this_week", "next_week", "this_month", "any"] as const;
export type Wanted = (typeof WANTED)[number];
export const INCLUDES = {
    surveyor: ["measuring", "corner_stones", "plan", "title_help"],
    advocate: ["reading", "writing", "video_call"],
} as const;
export type Includes = (typeof INCLUDES)[keyof typeof INCLUDES][number];
export type Side = "owner" | "buyer";

export interface HelperCard {
    id: string;
    kind: ProKind;
    name: string;
    area_name: string;
    works: Work[];
    by_video: boolean;
    certificate_year: number | null;
    stars: number | null;
    ratings: number;
    open_reports: number;
    km: number | null;
}
export type SeenPaper = "certificate" | "board_list" | "registration" | "tax" | "office_visit";
export interface Helper extends Omit<HelperCard, "km"> {
    languages: string[];
    charges_percent: number | null;
    charges_visit: number | null;
    phone: string | null;
    is_me: boolean;
    /** The day a reviewer saw it. */
    seen: Partial<Record<SeenPaper, string>>;
    jobs: number;
    days: number | null;
    words: { text: string; side: Side; area_name: string | null } | null;
}
export const HELPER_REPORTS = ["asked_money", "false_papers", "did_not_come", "both_sides", "other"] as const;
export type HelperReportReason = (typeof HELPER_REPORTS)[number];

// ---------------------------------------------------------------- asking for a price
export type RequestStatus = "open" | "booked" | "done" | "cancelled";
export type RequestKind = "surveyor" | "advocate";
export type Outcome = "no_problem_seen" | "problem";

export interface RequestRow {
    id: string;
    land_file_id: string;
    title: string;
    kind: RequestKind;
    work: Work;
    status: RequestStatus;
    created_at: string;
    asked: number;
    answers: number;
    chosen_name: string | null;
    professional_id: string | null;
    visit_at: string | null;
    done_at: string | null;
    outcome: Outcome | null;
    size_m2: number | null;
}
export interface Offer {
    id: string;
    professional_id: string | null;
    name: string;
    status: "asked" | "offered" | "declined" | "chosen" | "lost";
    price_ugx: number | null;
    includes: Includes[];
    visit_at: string | null;
    phone: string | null;
}
export interface Guest {
    id: string;
    kind: "neighbour" | "lc1" | "other";
    name: string;
    state: "invited" | "coming" | "not_coming";
}
export interface HelperRequest {
    id: string;
    land_file_id: string;
    title: string;
    area_name: string | null;
    size_m2: number | null;
    kind: RequestKind;
    work: Work;
    wanted: Wanted;
    status: RequestStatus;
    outcome: Outcome | null;
    outcome_note: string | null;
    done_at: string | null;
    side: Side;
    my_phone: string | null;
    rated: boolean;
    offers: Offer[];
    guests: Guest[];
    plan: (SurveyFacts & { plan_path: string; corner_paths: string[] }) | null;
    on_listing: boolean;
}
export type RatingAnswer = "yes" | "no" | "not_sure";

// ---------------------------------------------------------------- the helper's side
export interface JobRow {
    id: string;
    status: Offer["status"];
    request_status: RequestStatus;
    work: Work;
    wanted: Wanted;
    from_abroad: boolean;
    side: Side;
    area_name: string | null;
    size_m2: number | null;
    km: number | null;
    visit_at: string | null;
    price_ugx: number | null;
    created_at: string;
}
export interface Job extends JobRow {
    request_id: string;
    kind: RequestKind;
    approx_latitude: number | null;
    approx_longitude: number | null;
    others: number;
    includes: Includes[];
    outcome: Outcome | null;
    outcome_note: string | null;
    plan: SurveyFacts | null;
    /** Only after the owner chose them, and only while the work lasts. */
    latitude?: number | null;
    longitude?: number | null;
    phone?: string | null;
    asker_name?: string | null;
    guests?: Omit<Guest, "id">[];
    papers?: { id: string; check_id: string | null; path: string; mime_type: string }[];
}

export const PAPER_KINDS = ["certificate", "registration", "authority", "tax", "office"] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];
export type ProStatus = "draft" | "pending" | "approved" | "rejected" | "stopped";
export interface MyPro {
    id: string;
    kind: ProKind;
    name: string;
    registration_no: string;
    area_name: string;
    latitude: number | null;
    longitude: number | null;
    works: Work[];
    languages: string[];
    by_video: boolean;
    phone: string | null;
    show_phone: boolean;
    charges_percent: number | null;
    charges_visit: number | null;
    status: ProStatus;
    status_reason: string | null;
    submitted_at: string | null;
    missing: string[];
    /** People can find them now. */
    shows: boolean;
    /** The year that certificates are asked for. */
    year: number;
    papers: { id: string; kind: PaperKind; year: number | null; seen_on: string | null }[];
}

// ---------------------------------------------------------------- somebody who may do things for the owner
export const COMPANY_CAN = ["can_visit", "can_message", "can_photo", "can_change_price"] as const;
export const PERSON_CAN = ["can_visit", "can_video", "can_see_price", "can_read_messages"] as const;
export type Permission = (typeof COMPANY_CAN)[number] | (typeof PERSON_CAN)[number];
export type Allowed = Record<Permission, boolean>;
export const NOTHING_ALLOWED: Allowed = { can_visit: false, can_message: false, can_photo: false, can_change_price: false, can_video: false, can_see_price: false, can_read_messages: false };

export interface Grant extends Allowed {
    id: string;
    land_file_id: string;
    side: Side;
    kind: "company" | "person";
    professional_id: string | null;
    name: string;
    relation: string | null;
    knows_seller: RatingAnswer | null;
    status: "asked" | "active" | "declined" | "stopped" | "ended";
    ends_on: string;
    created_at: string;
    title: string;
    area_name: string | null;
}
export type LogAction =
    | "chosen" | "accepted" | "declined" | "changed" | "stopped" | "message" | "visit_accepted" | "visit_declined" | "visit_proposed"
    | "photo" | "price" | "visit_asked" | "visit_cancelled" | "visit_opened" | "visit_sent" | "video_call";
export interface LogLine {
    id: string;
    action: LogAction;
    detail: { path?: string; from?: number; to?: number; visit_at?: string; task_id?: string; enquiry_id?: string };
    at: string;
}
export interface GrantLog extends Grant {
    log: LogLine[];
    asked: number;
    visits: number;
    rated: boolean;
}
export interface ClientEnquiry {
    id: string;
    created_at: string;
    last_message: string | null;
    visit: { id: string; visit_at: string; status: "proposed" | "accepted" | "declined" | "cancelled"; from_buyer: boolean } | null;
}
export interface Client extends Grant {
    log: LogLine[];
    owner_name?: string | null;
    listing?: { id: string; status: string; price_ugx: number; size_m2: number; area_name: string } | null;
    place?: { latitude: number | null; longitude: number | null } | null;
    enquiries?: ClientEnquiry[];
    tasks?: { id: string; visit_at: string; sent_at: string | null }[];
}
export interface ClientMessage {
    id: string;
    body: string;
    created_at: string;
    helper_name: string | null;
    from: "helper" | "buyer" | "owner";
}

// ---------------------------------------------------------------- visits for somebody far away
export const VISIT_ASKS = ["corners", "road", "lives", "neighbours", "lc1"] as const;
export type VisitAsk = (typeof VISIT_ASKS)[number];
export const VISIT_PHOTOS = ["corner", "road", "next_door", "building", "other"] as const;
export type VisitPhotoKind = (typeof VISIT_PHOTOS)[number];
export const VISIT_LIVES = ["nobody", "tenant", "family", "other", "not_sure"] as const;
export const VISIT_ROADS = ["car", "motorcycle", "foot", "none"] as const;
export const VISIT_SELLERS = ["owner", "relative", "agent", "other", "not_sure"] as const;

/** What somebody saw. Null: not answered. */
export interface VisitAnswers {
    lives_there: (typeof VISIT_LIVES)[number] | null;
    road: (typeof VISIT_ROADS)[number] | null;
    size_m2: number | null;
    seller_is: (typeof VISIT_SELLERS)[number] | null;
    neighbours: { side: string; words: string }[];
    other_buyer: boolean | null;
    lc1_met: boolean | null;
    lc1_words: string | null;
    extra_answer: string | null;
}
export interface VisitTask extends VisitAnswers {
    id: string;
    folder: string;
    visit_at: string;
    asks: VisitAsk[];
    extra: string | null;
    can_video: boolean;
    owner_name: string | null;
    name: string;
    title: string;
    area_name: string | null;
    place: { latitude: number | null; longitude: number | null };
    price_ugx: number | null;
    messages: { body: string; mine: boolean; created_at: string }[] | null;
    photos: { id: string; kind: VisitPhotoKind }[];
}
/** What other people ask of whoever is signed in. */
export interface AskedOfMe {
    visits: { id: string; visit_at: string; can_video: boolean; area_name: string | null; owner_name: string | null }[];
    agrees: { id: string; area_name: string; answer: "yes" | "no" | null; seller_name: string | null }[];
}
export interface Visit extends Partial<VisitAnswers> {
    id: string;
    grant_id: string;
    helper_name: string;
    helper_kind: Grant["kind"];
    relation: string | null;
    knows_seller: RatingAnswer | null;
    visit_at: string;
    asks: VisitAsk[];
    extra: string | null;
    opened_at: string | null;
    sent_at: string | null;
    expires_at: string;
    /** An account took the link. The name is the one on that account. */
    taken: boolean;
    taken_by: string | null;
    photos?: { id: string; kind: VisitPhotoKind; path: string; taken_at: string; metres: number | null }[];
}
/** A visit that was sent has every answer. */
export type SentVisit = Visit & VisitAnswers & { sent_at: string; photos: NonNullable<Visit["photos"]> };
export const isSent = (visit: Visit): visit is SentVisit => visit.sent_at !== null;

export const AFTER_STEPS = ["agreement", "receipt", "stamp_duty", "land_office", "title", "search"] as const;
export type AfterStep = (typeof AFTER_STEPS)[number];
export interface PurchaseStep {
    id: string;
    land_file_id: string;
    step: AfterStep;
    done_on: string;
}

// ---------------------------------------------------------------- reviewers
export type ProCheck = "certificate" | "board_list" | "id_match" | "phone_call" | "registration" | "authority" | "tax" | "office_visit";
export interface ProQueueRow {
    id: string;
    kind: ProKind;
    name: string;
    area_name: string;
    status: ProStatus;
    submitted_at: string | null;
    open_reports: number;
    new_paper: boolean;
}
export interface ProReview extends Omit<MyPro, "papers" | "shows"> {
    papers: { id: string; kind: PaperKind; year: number | null; path: string }[];
    id_files: string[];
    checks: { check_type: ProCheck; year: number | null; ok: boolean; seen_on: string }[];
    reports: { id: string; reason: HelperReportReason; detail: string | null; status: "open" | "upheld" | "dismissed"; created_at: string }[];
}

/** Kept as short names, so that each reader sees them in their own language. */
export const LANGUAGES = ["english", "luganda", "runyankole", "rutooro", "lusoga", "luo", "ateso", "lugbara", "swahili"] as const;
