import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { deleteLocalCopy, keepLocalCopy, localCopy } from "@/lib/files";
import { newId } from "@/lib/landFile";
import { listingTodo, myProfile } from "@/lib/market/api";
import { sellerIdState, type IdAnswer, type SellerIdNow } from "@/lib/market/sellerId";
import { pick } from "@/lib/proof";
import { unwrap } from "@/lib/remote";
import type { LandStore, LandView } from "@/lib/store/landStore";
import { supabase } from "@/lib/supabase";

const WAYS = ["email", "google", "apple"] as const;

export interface Me {
    name: string | null;
    /** Only the person sees it, until they share it in a conversation. */
    phone: string | null;
    /** How they sign in. */
    ways: (typeof WAYS)[number][];
    /** When the account was made. */
    since: string | null;
    reviewer: boolean;
    /** Null for everyone who is not selling land. Nobody else is ever asked for an ID. */
    sellerId: SellerIdNow | null;
}

const ME = "me";
/** How many answers from a reviewer there were when the last ID was sent. */
const ID_SENT = "idSentAfter";

/** What was read last time, so that Settings is complete at once and without internet. Signing out removes it. */
export const knownMe = (store: LandView) => store.meta<Me>(ME);

export async function readMe(store: LandStore, userId: string, marketplace: boolean): Promise<Me> {
    const [profile, session, sellerId] = await Promise.all([myProfile(userId), supabase.auth.getSession(), marketplace ? readSellerId(store, userId) : null]);
    const user = session.data.session?.user;
    const used: unknown = user?.app_metadata.providers;
    const ways = WAYS.filter((way) => Array.isArray(used) && used.includes(way));
    const phone: unknown = user?.user_metadata.share_phone;
    const me: Me = {
        name: profile?.display_name?.trim() || null,
        phone: typeof phone === "string" && phone ? phone : null,
        ways: ways.length > 0 ? ways : ["email"],
        since: user?.created_at ?? null,
        reviewer: profile?.role === "reviewer",
        sellerId,
    };
    if (JSON.stringify(me) !== JSON.stringify(knownMe(store))) await store.setMeta(ME, me);
    return me;
}

// ---------------------------------------------------------------- the picture

/** The picture stays on this phone and is never sent. Signing out removes it with the other local copies. */
const PHOTO = "myPhoto";
const PHOTO_SIZE = 512;

export function myPhoto(view: LandView): string | null {
    const kept = view.meta<string>(PHOTO);
    return kept ? localCopy(kept) : null;
}

export async function changeMyPhoto(store: LandStore, source: "camera" | "library") {
    const picked = await pick(source, true);
    if (!picked) return;
    // Saving it again makes it small and drops hidden details, such as where it was taken.
    const picture = await ImageManipulator.manipulate(picked.uri).resize({ width: PHOTO_SIZE }).renderAsync();
    const small = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    const before = store.meta<string>(PHOTO);
    await store.setMeta(PHOTO, await keepLocalCopy(small.uri, `me-${newId()}.jpg`));
    if (before) await deleteLocalCopy(nameOf(before));
}

export async function removeMyPhoto(store: LandStore) {
    const before = store.meta<string>(PHOTO);
    await store.setMeta(PHOTO, null);
    if (before) await deleteLocalCopy(nameOf(before));
}

const nameOf = (kept: string) => kept.split("/").pop() ?? kept;

// ---------------------------------------------------------------- the ID of a seller

const idAnswers = async (userId: string) =>
    unwrap(await supabase.from("seller_checks").select("id,result,seen_on").eq("user_id", userId).eq("check_type", "identity")) as IdAnswer[];

export async function readSellerId(store: LandStore, userId: string): Promise<SellerIdNow | null> {
    const [listing] = unwrap(await supabase.from("listings").select("id").eq("seller_id", userId).order("created_at", { ascending: false }).limit(1)) as { id: string }[];
    if (!listing) return null;
    const [answers, todo] = await Promise.all([idAnswers(userId), listingTodo(listing.id)]);
    return sellerIdState(answers, !todo.includes("identity"), store.meta<number>(ID_SENT));
}

/** After an ID was sent: older answers from a reviewer are about the ID before it. */
export async function rememberIdSent(store: LandStore, userId: string) {
    await store.setMeta(ID_SENT, (await idAnswers(userId)).length);
}
