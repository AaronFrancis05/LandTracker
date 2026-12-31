import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Platform } from "react-native";

import { t } from "@/i18n";

import { keepLocalCopy, readBytes } from "./files";
import { newId } from "./landFile";
import type { DocumentKind, LandDocument } from "./store/types";

export type ProofSource = "camera" | "library" | "pdf";

/** The same limits as the storage bucket, so a file is refused here and not hours later. */
export const MAX_BYTES = 15 * 1024 * 1024;
export const FILE_TYPES: Readonly<Record<string, string>> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "application/pdf": "pdf",
};
const EXTENSIONS: Readonly<Record<string, string>> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", pdf: "application/pdf",
};

export function mimeTypeOf(reported: string | null | undefined, name: string): string | null {
    const type = reported?.toLowerCase().replace("image/jpg", "image/jpeg");
    if (type && type in FILE_TYPES) return type;
    return EXTENSIONS[name.split(/[?#]/)[0]?.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

export interface Picked {
    uri: string;
    mimeType: string | null;
    /** Pixels across. Only for photos. */
    width?: number;
}

/** `square`: the phone's own page to cut the photo comes after it. */
export async function pick(source: ProofSource, square = false): Promise<Picked | null> {
    if (source === "pdf") {
        const result = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
        const file = result.canceled ? undefined : result.assets[0];
        return file ? { uri: file.uri, mimeType: mimeTypeOf(file.mimeType, file.name) } : null;
    }
    if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        throw new Error(t("check.cameraDenied"));
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, exif: false, ...(square && { allowsEditing: true, aspect: [1, 1] }) };
    const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const photo = result.canceled ? undefined : result.assets[0];
    return photo ? { uri: photo.uri, mimeType: mimeTypeOf(photo.mimeType, photo.fileName ?? photo.uri), width: photo.width } : null;
}

/** Where a site photo was taken. Never blocks the photo: no permission simply means no location. */
export async function whereTaken() {
    try {
        if (!(await Location.requestForegroundPermissionsAsync()).granted) return null;
        const recent = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 100 });
        return (recent ?? (await Location.getCurrentPositionAsync({}))).coords;
    } catch {
        return null;
    }
}

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

export interface ProofRequest {
    userId: string;
    landFileId: string;
    checkId: string | null;
    source: ProofSource;
}

/** Lets the user choose a file, keeps a copy on the phone and describes it. Null when they cancel. */
export async function addProof({ userId, landFileId, checkId, source }: ProofRequest): Promise<LandDocument | null> {
    const picked = await pick(source);
    if (!picked) return null;
    const extension = picked.mimeType && FILE_TYPES[picked.mimeType];
    if (!picked.mimeType || !extension) throw new Error(t("check.wrongType"));

    const bytes = await readBytes(picked.uri);
    if (bytes.byteLength > MAX_BYTES) throw new Error(t("check.tooBig"));
    const id = newId();
    const [localUri, digest, place] = await Promise.all([
        keepLocalCopy(picked.uri, `${id}.${extension}`),
        Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes),
        source === "camera" && checkId === "site_visit" ? whereTaken() : null,
    ]);
    return {
        id,
        land_file_id: landFileId,
        check_id: checkId,
        kind: kindOf(checkId, source),
        storage_path: `${userId}/${landFileId}/${id}.${extension}`,
        sha256: hex(digest),
        mime_type: picked.mimeType,
        issued_on: null,
        // In a browser, "camera" can be any file on the computer, so only the phone app counts.
        captured_in_app: source === "camera" && Platform.OS !== "web",
        captured_latitude: place?.latitude ?? null,
        captured_longitude: place?.longitude ?? null,
        created_at: new Date().toISOString(),
        local_uri: localUri,
    };
}

function kindOf(checkId: string | null, source: ProofSource): DocumentKind {
    if (checkId === "registry_search") return "search_letter";
    if (checkId === "site_visit" && source !== "pdf") return "site_photo";
    return source === "pdf" ? "pdf" : "photo";
}
