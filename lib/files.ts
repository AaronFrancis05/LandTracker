import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Photos wait here until they are uploaded. The camera's own copy can be deleted by the phone at any time. */
const folder = () => new Directory(Paths.document, "land-documents");

export async function keepLocalCopy(uri: string, name: string): Promise<string> {
    if (!folder().exists) folder().create({ intermediates: true });
    const target = new File(folder(), name);
    if (target.exists) target.delete();
    await new File(uri).copy(target);
    return target.uri;
}

/** Where a kept copy is now. An iPhone moves the app's folder when the app is updated, so only the name of the file is sure. */
export const localCopy = (kept: string): string => new File(folder(), kept.split("/").pop() ?? "").uri;

export async function readBytes(uri: string): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(await new File(uri).arrayBuffer());
}

export async function deleteLocalCopy(documentId: string): Promise<void> {
    if (!folder().exists) return;
    for (const item of folder().list()) if (item instanceof File && item.name.startsWith(documentId)) item.delete();
}

export async function deleteAllLocalCopies(): Promise<void> {
    if (folder().exists) folder().delete();
}

export async function shareText(name: string, text: string, mimeType: string): Promise<void> {
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType });
}
