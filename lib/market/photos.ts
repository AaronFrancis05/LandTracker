import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { deleteLocalCopy, readBytes } from "@/lib/files";
import { newId } from "@/lib/landFile";
import { addProof, pick, type ProofSource } from "@/lib/proof";
import { documentUrl, unwrap } from "@/lib/remote";
import type { LandDocument } from "@/lib/store/types";
import { supabase } from "@/lib/supabase";

import { signedUrl } from "./api";
import { toOutline, type Aerial, type Point } from "./outline";

export const MAX_PHOTOS = 8;

/** Publishes a smaller copy. Saving it again also drops the hidden details, such as where it was taken. */
export async function publishPhoto(listingId: string, document: LandDocument) {
    const source = document.local_uri ?? (await documentUrl(document.storage_path));
    const picture = await ImageManipulator.manipulate(source).resize({ width: 1280 }).renderAsync();
    const small = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    const id = newId();
    const path = `${listingId}/${id}.jpg`;
    const { error } = await supabase.storage.from("listing-photos").upload(path, await readBytes(small.uri), { contentType: "image/jpeg" });
    if (error) throw error;
    unwrap(await supabase.from("listing_photos").insert({ id, listing_id: listingId, document_id: document.id, storage_path: path }));
}

export interface PublishedPhoto {
    id: string;
    document_id: string;
    storage_path: string;
}

export async function publishedPhotos(listingId: string): Promise<PublishedPhoto[]> {
    return unwrap(await supabase.from("listing_photos").select("id,document_id,storage_path").eq("listing_id", listingId).order("created_at")) as PublishedPhoto[];
}

/** The file goes before its row. Without the row the seller may no longer see the file, and then it cannot be deleted. */
async function removeFile(path: string) {
    const { error } = await supabase.storage.from("listing-photos").remove([path]);
    if (error) throw error;
}

export async function unpublishPhoto(photo: PublishedPhoto) {
    await removeFile(photo.storage_path);
    unwrap(await supabase.from("listing_photos").delete().eq("id", photo.id));
}

// ---------------------------------------------------------------- the photo from above

/** Wide enough to fill a tablet, small enough for a slow connection. */
const AERIAL_WIDTH = 1600;

export interface AerialPicture {
    uri: string;
    width: number;
    height: number;
}

/** A smaller copy of a photo on the phone. Saving it again drops the hidden details, such as where it was taken. Null when they cancel. */
export async function chooseAerial(): Promise<AerialPicture | null> {
    const picked = await pick("library");
    if (!picked) return null;
    const work = ImageManipulator.manipulate(picked.uri);
    if ((picked.width ?? 0) > AERIAL_WIDTH) work.resize({ width: AERIAL_WIDTH });
    const { uri, width, height } = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
    return { uri, width, height };
}

interface AerialRow {
    id: string;
    storage_path: string;
    width: number;
    height: number;
    outline: number[];
}
async function aerialRow(listingId: string): Promise<AerialRow | null> {
    return (unwrap(await supabase.from("listing_aerials").select("id,storage_path,width,height,outline").eq("listing_id", listingId)) as AerialRow[])[0] ?? null;
}

export async function myAerial(listingId: string): Promise<Aerial | null> {
    const row = await aerialRow(listingId);
    return row && { path: row.storage_path, width: row.width, height: row.height, outline: row.outline.map(Number) };
}
export const aerialPicture = async ({ path, width, height }: Aerial): Promise<AerialPicture> => ({ uri: await signedUrl("listing-photos", path), width, height });

export async function moveCorners(listingId: string, corners: Point[]) {
    unwrap(await supabase.from("listing_aerials").update({ outline: toOutline(corners) }).eq("listing_id", listingId));
}

/** Puts this photo in the place of the one before. */
export async function saveAerial(listingId: string, picture: AerialPicture, corners: Point[]) {
    const id = newId();
    const path = `${listingId}/${id}.jpg`;
    const { error } = await supabase.storage.from("listing-photos").upload(path, await readBytes(picture.uri), { contentType: "image/jpeg" });
    if (error) throw error;
    await removeAerial(listingId);
    unwrap(await supabase.from("listing_aerials").insert({ id, listing_id: listingId, storage_path: path, width: picture.width, height: picture.height, outline: toOutline(corners) }));
}

export async function removeAerial(listingId: string) {
    const row = await aerialRow(listingId);
    if (!row) return;
    await removeFile(row.storage_path);
    unwrap(await supabase.from("listing_aerials").delete().eq("id", row.id));
}

/** The seller's ID goes straight to storage that only a reviewer can open. No copy stays in the land file. */
export async function sendSellerId(userId: string, source: ProofSource): Promise<boolean> {
    const picked = await addProof({ userId, landFileId: "id", checkId: null, source });
    if (!picked?.local_uri) return false;
    const extension = picked.storage_path.split(".").pop();
    const { error } = await supabase.storage
        .from("seller-id")
        .upload(`${userId}/${picked.id}.${extension}`, await readBytes(picked.local_uri), { contentType: picked.mime_type });
    await deleteLocalCopy(picked.id);
    if (error) throw error;
    return true;
}
