import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { deleteLocalCopy, readBytes } from "@/lib/files";
import { newId } from "@/lib/landFile";
import { addProof, type ProofSource } from "@/lib/proof";
import { documentUrl, unwrap } from "@/lib/remote";
import type { LandDocument } from "@/lib/store/types";
import { supabase } from "@/lib/supabase";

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

export async function unpublishPhoto(photo: PublishedPhoto) {
    unwrap(await supabase.from("listing_photos").delete().eq("id", photo.id));
    await supabase.storage.from("listing-photos").remove([photo.storage_path]);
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
