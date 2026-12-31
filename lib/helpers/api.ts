import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { t } from "@/i18n";
import { readBytes } from "@/lib/files";
import { newId } from "@/lib/landFile";
import { call } from "@/lib/market/api";
import { FILE_TYPES, MAX_BYTES, pick, type Picked, type ProofSource } from "@/lib/proof";
import { unwrap } from "@/lib/remote";
import type { Taken } from "@/lib/report/link";
import { supabase } from "@/lib/supabase";

import type {
    AskedOfMe,
    AfterStep, Allowed, Client, ClientMessage, Grant, GrantLog, Guest, Helper, HelperCard, HelperReportReason, HelperRequest, Includes, Job, JobRow, MyPro, Outcome, PaperKind, ProCheck,
    ProKind, ProQueueRow, ProReview, PurchaseStep, RatingAnswer, RequestRow, Visit, VisitAnswers, VisitAsk, VisitPhotoKind, VisitTask, Wanted, Work,
} from "./types";

// ---------------------------------------------------------------- finding somebody
export const findHelpers = (kind: ProKind, area: string, landFileId: string | null, offset = 0) =>
    call<HelperCard[]>("find_helpers", { p_kind: kind, p_area: area.trim() || null, p_land_file_id: landFileId, p_offset: offset });
export const HELPERS_PAGE = 30;
export const getHelper = (id: string) => call<Helper | null>("get_helper", { p_id: id });
export const reportHelper = (id: string, reason: HelperReportReason, detail: string) => call("report_helper", { p_id: id, p_reason: reason, p_detail: detail });

// ---------------------------------------------------------------- asking for a price
export const askHelpers = (landFileId: string, work: Work, wanted: Wanted, professionalIds: string[], fromAbroad: boolean) =>
    call<string>("ask_helpers", { p_land_file_id: landFileId, p_work: work, p_wanted: wanted, p_professional_ids: professionalIds, p_from_abroad: fromAbroad });
export const myRequests = (landFileId: string | null) => call<RequestRow[]>("my_requests", { p_land_file_id: landFileId });
export const getRequest = (id: string) => call<HelperRequest | null>("get_request", { p_id: id });
export const chooseOffer = (offerId: string, phone: string) => call("choose_offer", { p_offer_id: offerId, p_phone: phone });
export const cancelRequest = (id: string) => call("cancel_request", { p_id: id });
export const putSurveyOnListing = (requestId: string) => call("put_survey_on_listing", { p_request_id: requestId });
export async function addGuest(requestId: string, kind: Guest["kind"], name: string) {
    unwrap(await supabase.from("survey_guests").insert({ id: newId(), request_id: requestId, kind, name: name.trim() }));
}
export async function changeGuest(id: string, state: Guest["state"]) {
    unwrap(await supabase.from("survey_guests").update({ state }).eq("id", id));
}
export async function removeGuest(id: string) {
    unwrap(await supabase.from("survey_guests").delete().eq("id", id));
}
export interface Rating {
    stars: number;
    onDay: RatingAnswer | null;
    withNeighbours: RatingAnswer | null;
    askedMore: RatingAnswer | null;
    words: string;
}
export const rateHelper = (rating: Rating, of: { requestId: string } | { grantId: string }) =>
    call("rate_helper", {
        p_stars: rating.stars, p_on_day: rating.onDay, p_with_neighbours: rating.withNeighbours, p_asked_more: rating.askedMore, p_words: rating.words,
        p_request_id: "requestId" in of ? of.requestId : null, p_grant_id: "grantId" in of ? of.grantId : null,
    });

// ---------------------------------------------------------------- joining and working
export const myPro = () => call<MyPro | null>("my_pro");
export type ProDraft = Pick<MyPro, "kind" | "name" | "registration_no" | "area_name" | "latitude" | "longitude" | "works" | "languages" | "by_video" | "show_phone" | "charges_percent" | "charges_visit"> & { phone: string };
export const savePro = (draft: ProDraft) =>
    call<string>("save_pro", {
        p_kind: draft.kind, p_name: draft.name, p_registration_no: draft.registration_no, p_area_name: draft.area_name, p_latitude: draft.latitude, p_longitude: draft.longitude,
        p_works: draft.works, p_languages: draft.languages, p_by_video: draft.by_video, p_phone: draft.phone, p_show_phone: draft.show_phone,
        p_charges_percent: draft.charges_percent, p_charges_visit: draft.charges_visit,
    });
export const submitPro = () => call("submit_pro");

type FileBucket = "pro-papers" | "helper-files";
/** Puts one chosen file online and gives its place. Null when they cancel. */
async function sendFile(bucket: FileBucket, folder: string, source: ProofSource, id = newId()): Promise<string | null> {
    const picked = await pick(source);
    return picked && putFile(bucket, folder, picked, id);
}
async function putFile(bucket: FileBucket, folder: string, picked: Picked, id: string): Promise<string> {
    const extension = picked.mimeType && FILE_TYPES[picked.mimeType];
    if (!picked.mimeType || !extension) throw new Error(t("check.wrongType"));
    const bytes = await readBytes(picked.uri);
    if (bytes.byteLength > MAX_BYTES) throw new Error(t("check.tooBig"));
    const path = `${folder}/${id}.${extension}`;
    const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: picked.mimeType });
    if (error) throw error;
    return path;
}
export async function addProPaper(userId: string, kind: PaperKind, year: number | null, source: ProofSource): Promise<boolean> {
    const id = newId();
    const path = await sendFile("pro-papers", userId, source, id);
    if (!path) return false;
    await call("add_pro_paper", { p_id: id, p_kind: kind, p_year: year, p_path: path });
    return true;
}

export const myJobs = () => call<JobRow[]>("my_jobs");
export const getJob = (offerId: string) => call<Job | null>("get_job", { p_offer_id: offerId });
export const answerJob = (offerId: string, price: number, includes: Includes[], visitAt: Date) =>
    call("answer_job", { p_offer_id: offerId, p_price_ugx: price, p_includes: includes, p_visit_at: visitAt.toISOString() });
export const declineJob = (offerId: string) => call("decline_job", { p_offer_id: offerId });
export const sendJobFile = (requestId: string, source: ProofSource) => sendFile("helper-files", requestId, source);
export interface PlanDraft {
    size: number;
    corners: number;
    sides: number[];
    planPath: string;
    cornerPaths: string[];
    neighboursThere: number;
    neighboursTotal: number;
    declared: boolean;
}
export const sendPlan = (offerId: string, plan: PlanDraft) =>
    call("send_plan", {
        p_offer_id: offerId, p_size_m2: plan.size, p_corners: plan.corners, p_sides: plan.sides, p_plan_path: plan.planPath, p_corner_paths: plan.cornerPaths,
        p_neighbours_there: plan.neighboursThere, p_neighbours_total: plan.neighboursTotal, p_declared: plan.declared,
    });
export const finishJob = (offerId: string, outcome: Outcome, note: string) => call("finish_job", { p_offer_id: offerId, p_outcome: outcome, p_note: note });

// ---------------------------------------------------------------- what somebody may do for the owner
export const chooseCompany = (landFileId: string, professionalId: string, can: Allowed, endsOn: string) =>
    call<string>("choose_company", {
        p_land_file_id: landFileId, p_professional_id: professionalId, p_can_visit: can.can_visit, p_can_message: can.can_message, p_can_photo: can.can_photo, p_can_change_price: can.can_change_price, p_ends_on: endsOn,
    });
export const addPersonHelper = (landFileId: string, person: { name: string; relation: string; knowsSeller: RatingAnswer }, can: Allowed, endsOn: string) =>
    call<string>("add_person_helper", {
        p_land_file_id: landFileId, p_name: person.name, p_relation: person.relation, p_knows_seller: person.knowsSeller,
        p_can_visit: can.can_visit, p_can_video: can.can_video, p_can_see_price: can.can_see_price, p_can_read_messages: can.can_read_messages, p_ends_on: endsOn,
    });
export const changeGrant = (id: string, can: Allowed, endsOn: string) => call("change_grant", { p_id: id, p_can: can, p_ends_on: endsOn });
export const stopGrant = (id: string) => call("stop_grant", { p_id: id });
export const myHelpers = (landFileId: string | null) => call<Grant[]>("my_helpers", { p_land_file_id: landFileId });
export const getHelperLog = (id: string) => call<GrantLog | null>("get_helper_log", { p_id: id });

export const myClients = () => call<Grant[]>("my_clients");
export const getClient = (id: string) => call<Client>("get_client", { p_id: id });
export const answerClient = (id: string, accept: boolean) => call("answer_client", { p_id: id, p_accept: accept });
export const clientMessages = (grantId: string, enquiryId: string) => call<ClientMessage[]>("client_messages", { p_grant_id: grantId, p_enquiry_id: enquiryId });
export const clientAnswer = (grantId: string, enquiryId: string, body: string) => call("client_answer", { p_grant_id: grantId, p_enquiry_id: enquiryId, p_body: body });
export const clientVisit = (grantId: string, visitId: string, accept: boolean) => call("client_visit", { p_grant_id: grantId, p_visit_id: visitId, p_accept: accept });
export const clientPrice = (grantId: string, price: number) => call("client_price", { p_grant_id: grantId, p_price_ugx: price });
export async function clientPhoto(grantId: string, source: ProofSource) {
    const path = await sendFile("helper-files", grantId, source);
    if (path) await call("client_photo", { p_grant_id: grantId, p_path: path });
}

// ---------------------------------------------------------------- visits for somebody far away
export const askVisit = (grantId: string, visitAt: Date, asks: VisitAsk[], extra: string) =>
    call<{ id: string; token: string | null }>("ask_visit", { p_grant_id: grantId, p_visit_at: visitAt.toISOString(), p_asks: asks, p_extra: extra });
export const cancelTask = (id: string) => call("cancel_task", { p_id: id });
export const newTaskLink = (id: string) => call<string>("new_task_link", { p_id: id });
export const myVisits = (landFileId: string) => call<Visit[]>("my_visits", { p_land_file_id: landFileId });

/** The link gives the visit to the account that opens it first. After that it opens by its number. */
export const takeVisit = (token: string) => call<Taken>("take_visit", { p_token: token });
export const openTask = (id: string) => call<VisitTask | null>("open_task", { p_task_id: id });
export const saveTask = (id: string, answers: Partial<VisitAnswers>) => call("save_task", { p_answers: answers, p_task_id: id });
export const sendTask = (id: string) => call("send_task", { p_task_id: id });
/** Visits and agreements that somebody else asks of this person. */
export const askedOfMe = () => call<AskedOfMe>("asked_of_me");

const VISIT_WIDTH = 1600;
type Place = { latitude: number; longitude: number } | null;
/** The place goes to the owner of the visit only. It is not left inside the photo itself. */
export async function addTaskPhoto({ id, folder }: Pick<VisitTask, "id" | "folder">, kind: VisitPhotoKind, picked: Picked, place: Place) {
    const work = ImageManipulator.manipulate(picked.uri);
    if ((picked.width ?? 0) > VISIT_WIDTH) work.resize({ width: VISIT_WIDTH });
    const small = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    await putTaskPhoto(id, folder, kind, await readBytes(small.uri), place);
}
/** One picture out of the video call. It goes with the other photos of the visit. */
export const addTaskFrame = (id: string, folder: string, base64: string, place: Place) => putTaskPhoto(id, folder, "other", Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0)), place);

async function putTaskPhoto(id: string, folder: string, kind: VisitPhotoKind, bytes: Uint8Array<ArrayBuffer>, place: Place) {
    const path = `${folder}/${newId()}.jpg`;
    const { error } = await supabase.storage.from("visit-photos").upload(path, bytes, { contentType: "image/jpeg" });
    if (error) throw error;
    await call("add_task_photo", { p_kind: kind, p_path: path, p_latitude: place?.latitude ?? null, p_longitude: place?.longitude ?? null, p_task_id: id });
}

// ---------------------------------------------------------------- after the sale
export const purchaseSteps = async (landFileId: string) => unwrap(await supabase.from("purchase_steps").select("id,land_file_id,step,done_on").eq("land_file_id", landFileId)) as PurchaseStep[];
export async function addPurchaseStep(landFileId: string, step: AfterStep, doneOn: string) {
    unwrap(await supabase.from("purchase_steps").insert({ id: newId(), land_file_id: landFileId, step, done_on: doneOn }));
}
export async function removePurchaseStep(id: string) {
    unwrap(await supabase.from("purchase_steps").delete().eq("id", id));
}

// ---------------------------------------------------------------- reviewers
export const proQueue = () => call<ProQueueRow[]>("pro_queue");
export const reviewPro = (id: string) => call<ProReview>("review_pro", { p_id: id });
export const recordProCheck = (id: string, type: ProCheck, ok: boolean, year: number | null) => call("record_pro_check", { p_id: id, p_check_type: type, p_ok: ok, p_year: year });
export const decidePro = (id: string, approve: boolean, reason: string) => call("decide_pro", { p_id: id, p_approve: approve, p_reason: reason });
export const decideProReport = (reportId: string, uphold: boolean) => call("decide_pro_report", { p_report_id: reportId, p_uphold: uphold });
