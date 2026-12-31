import { unwrap } from "@/lib/remote";
import { supabase } from "@/lib/supabase";

import type {
    Enquiry, EnquiryRow, Listing, ListingCard, ListingReport, Message, MyListing, Organisation, Purpose, ReportReason, Review, ReviewRow, SellerProof, Visit,
} from "./types";
import type { Tenure } from "@/lib/checks";

/** Every rule is enforced in the database (supabase/migrations). These only ask. */
export async function call<T>(name: string, values: Record<string, unknown> = {}): Promise<T> {
    return unwrap(await supabase.rpc(name, values)) as T;
}


export interface SearchFilters {
    area: string;
    minPrice: number | null;
    maxPrice: number | null;
    minSize: number | null;
    maxSize: number | null;
    tenure: Tenure | null;
    purpose: Purpose | null;
}
export const NO_FILTERS: SearchFilters = { area: "", minPrice: null, maxPrice: null, minSize: null, maxSize: null, tenure: null, purpose: null };
export const PAGE_SIZE = 20;

// ---------------------------------------------------------------- anyone
export const searchListings = (filters: SearchFilters, offset = 0) =>
    call<ListingCard[]>("search_listings", {
        p_area: filters.area.trim() || null, p_min_price: filters.minPrice, p_max_price: filters.maxPrice, p_min_size: filters.minSize,
        p_max_size: filters.maxSize, p_tenure: filters.tenure, p_purpose: filters.purpose, p_offset: offset,
    });
export const getListing = (id: string) => call<Listing | null>("get_listing", { p_listing_id: id });
export const reportListing = (id: string, reason: ReportReason, detail: string) => call("report_listing", { p_listing_id: id, p_reason: reason, p_detail: detail });

// ---------------------------------------------------------------- sellers
export interface ListingDraft {
    landFileId: string;
    price: number;
    size: number;
    purpose: Purpose;
    areaName: string;
    description: string;
    organisationId: string | null;
}
export async function myListing(landFileId: string): Promise<MyListing | null> {
    return (unwrap(await supabase.from("listings").select("*").eq("land_file_id", landFileId)) as MyListing[])[0] ?? null;
}
export async function myListingFileId(listingId: string): Promise<string | null> {
    const rows = unwrap(await supabase.from("listings").select("land_file_id").eq("id", listingId)) as { land_file_id: string }[];
    return rows[0]?.land_file_id ?? null;
}
export const saveListing = (draft: ListingDraft) =>
    call<string>("save_listing", {
        p_land_file_id: draft.landFileId, p_price_ugx: draft.price, p_size_m2: draft.size, p_purpose: draft.purpose,
        p_area_name: draft.areaName, p_description: draft.description, p_organisation_id: draft.organisationId,
    });
export const listingTodo = (id: string) => call<string[]>("listing_todo", { p_listing_id: id });
export const submitListing = (id: string, termsVersion: string) => call("submit_listing", { p_listing_id: id, p_agreement_version: termsVersion });
export const changeListing = (id: string, action: "withdraw" | "available" | "renew") => call("change_listing", { p_listing_id: id, p_action: action });
export const myListingReports = (id: string) => call<ListingReport[]>("my_listing_reports", { p_listing_id: id });
export const replyToReport = (id: string, reply: string) => call("reply_to_report", { p_report_id: id, p_reply: reply });
export async function commissionRate(): Promise<number> {
    const rows = unwrap(await supabase.from("app_settings").select("commission_rate")) as { commission_rate: number }[];
    return rows[0]?.commission_rate ?? 0;
}
export async function myOrganisations(): Promise<Organisation[]> {
    return unwrap(await supabase.from("organisations").select("id,name,registration_no,status").order("created_at")) as Organisation[];
}
export async function addOrganisation(organisation: Pick<Organisation, "id" | "name" | "registration_no">) {
    unwrap(await supabase.from("organisations").insert(organisation));
}

// ---------------------------------------------------------------- buyers and sellers
export const startEnquiry = (listingId: string) => call<string>("start_enquiry", { p_listing_id: listingId });
export const myEnquiries = () => call<EnquiryRow[]>("my_enquiries");
export const getEnquiry = (id: string) => call<Enquiry>("get_enquiry", { p_enquiry_id: id });
export async function messagesOf(enquiryId: string): Promise<Message[]> {
    const newest = unwrap(await supabase.from("messages").select("*").eq("enquiry_id", enquiryId).order("created_at", { ascending: false }).limit(200));
    return (newest as Message[]).reverse();
}
export async function visitsOf(enquiryId: string): Promise<Visit[]> {
    return unwrap(await supabase.from("visits").select("*").eq("enquiry_id", enquiryId).order("created_at")) as Visit[];
}
export const sendMessage = (enquiryId: string, body: string) => call<Message>("send_message", { p_enquiry_id: enquiryId, p_body: body });
export const sharePhone = (enquiryId: string, phone: string) => call("share_phone", { p_enquiry_id: enquiryId, p_phone: phone });
export const proposeVisit = (enquiryId: string, visitAt: Date) => call("propose_visit", { p_enquiry_id: enquiryId, p_visit_at: visitAt.toISOString() });
export const answerVisit = (visitId: string, answer: "accepted" | "declined" | "cancelled") => call("answer_visit", { p_visit_id: visitId, p_answer: answer });
export const setBlock = (enquiryId: string, block: boolean) => call("set_block", { p_enquiry_id: enquiryId, p_block: block });
export interface PlotNumbers {
    county: string | null;
    block: string | null;
    plot: string | null;
    volume: string | null;
    folio: string | null;
}
export const requestPlotNumbers = (listingId: string) => call<PlotNumbers>("request_plot_numbers", { p_listing_id: listingId });
export const makeBuyerFile = (enquiryId: string) => call<string>("make_buyer_file", { p_enquiry_id: enquiryId });
export const sellerProof = (landFileId: string) => call<SellerProof[]>("seller_proof", { p_land_file_id: landFileId });
export const agreeDeal = (enquiryId: string) => call("agree_deal", { p_enquiry_id: enquiryId });
export async function completeDeal(enquiryId: string, price: number, proofDocumentId: string | null) {
    await call("complete_deal", { p_enquiry_id: enquiryId, p_sale_price_ugx: price, p_proof_document_id: proofDocumentId });
    // The server works out any commission by itself. The sale is saved even if this does not get through.
    await supabase.functions.invoke("settle-deal", { body: { enquiry_id: enquiryId } }).catch(() => undefined);
}

// ---------------------------------------------------------------- reviewers
export interface Profile {
    role: string;
    display_name: string | null;
}
export async function myProfile(userId: string): Promise<Profile | null> {
    return (unwrap(await supabase.from("profiles").select("role,display_name").eq("id", userId)) as Profile[])[0] ?? null;
}
export async function saveMyName(userId: string, name: string) {
    unwrap(await supabase.from("profiles").update({ display_name: name }).eq("id", userId));
}
export const reviewQueue = () => call<ReviewRow[]>("review_queue");
export const reviewListing = (id: string) => call<Review>("review_listing", { p_listing_id: id });
export const recordSellerCheck = (id: string, type: string, ok: boolean) => call("record_seller_check", { p_listing_id: id, p_check_type: type, p_ok: ok });
export const recordPlatformSearch = (id: string, issuedOn: string, matches: boolean, note: string) =>
    call("record_platform_search", { p_listing_id: id, p_issued_on: issuedOn, p_matches: matches, p_note: note });
/** Opening an ID is written down first. Without that the storage gives nothing. */
export async function openIdPhoto(path: string): Promise<string> {
    await call("open_id_photo", { p_path: path });
    return signedUrl("seller-id", path);
}
export const decideListing = (id: string, approve: boolean, reason: string) => call("decide_listing", { p_listing_id: id, p_approve: approve, p_reason: reason });
export const decideReport = (id: string, uphold: boolean, message: string) => call("decide_report", { p_report_id: id, p_uphold: uphold, p_message: message });

// ---------------------------------------------------------------- stored files
export type Bucket = "listing-photos" | "seller-id" | "land-documents" | "pro-papers" | "helper-files" | "visit-photos";
export async function signedUrl(bucket: Bucket, path: string): Promise<string> {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
}
