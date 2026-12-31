import { unwrap } from "@/lib/remote";
import { supabase } from "@/lib/supabase";

import type { Taken } from "@/lib/report/link";

import { call, type SearchFilters } from "./api";
import type { LivesThere, Measured, MustAgree, MustAgreeRelation } from "./types";

// ---------------------------------------------------------------- the seller's answers
export const saveListingAnswers = (id: string, measured: Measured | null, livesThere: LivesThere | null) =>
    call("save_listing_answers", { p_listing_id: id, p_measured: measured, p_lives_there: livesThere });
export const listingPeople = async (id: string) => (await call<MustAgree[] | null>("listing_people", { p_listing_id: id })) ?? [];
export const addMustAgree = (id: string, name: string, relation: MustAgreeRelation) => call<string>("add_must_agree", { p_listing_id: id, p_name: name, p_relation: relation });
/** Gives the secret part of the link. It is shown only now. */
export const askMustAgree = (personId: string) => call<string>("ask_must_agree", { p_id: personId });
export const removeMustAgree = (personId: string) => call("remove_must_agree", { p_id: personId });

// ---------------------------------------------------------------- the person who must agree
export interface AgreeQuestion {
    name: string;
    relation: MustAgreeRelation;
    answer: "yes" | "no" | null;
    area_name: string;
    size_m2: number;
    seller_name: string | null;
}
export const takeAgree = (token: string) => call<Taken>("take_agree", { p_token: token });
export const openAgree = (id: string) => call<AgreeQuestion | null>("open_agree", { p_id: id });
export const answerAgree = (id: string, answer: "yes" | "no") => call("answer_agree", { p_id: id, p_answer: answer });

// ---------------------------------------------------------------- how many people looked
export interface ListingNumbers {
    looked: number;
    asked: number;
}
export const listingNumbers = (id: string) => call<ListingNumbers | null>("listing_numbers", { p_listing_id: id });
/** Never in the way of the page: when it does not get through, one person is not counted. */
export const noteView = (id: string) => call("note_view", { p_listing_id: id }).catch(() => undefined);

// ---------------------------------------------------------------- "Tell me about new land"
export interface LandAlert {
    id: string;
    area: string;
    tenure: SearchFilters["tenure"];
    purpose: SearchFilters["purpose"];
    min_price: number | null;
    max_price: number | null;
    min_size: number | null;
    max_size: number | null;
    /** Land that was listed since they last looked. */
    fresh: number;
}
export const myAlerts = () => call<LandAlert[]>("my_alerts");
export async function addAlert(filters: SearchFilters) {
    unwrap(
        await supabase.from("land_alerts").insert({
            area: filters.area.trim(), tenure: filters.tenure, purpose: filters.purpose,
            min_price: filters.minPrice, max_price: filters.maxPrice, min_size: filters.minSize, max_size: filters.maxSize,
        }),
    );
}
export async function alertSeen(id: string) {
    unwrap(await supabase.from("land_alerts").update({ seen_at: new Date().toISOString() }).eq("id", id));
}
export async function removeAlert(id: string) {
    unwrap(await supabase.from("land_alerts").delete().eq("id", id));
}

/** Where this phone keeps which conversation a buyer's land file came from. */
export const sellerOf = (landFileId: string) => `enquiryOf:${landFileId}`;
