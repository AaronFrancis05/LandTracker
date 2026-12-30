/** On the web the chosen file is kept as a data address, so it survives a page reload. */
export async function keepLocalCopy(uri: string, _name: string): Promise<string> {
    const blob = await (await fetch(uri)).blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

export const localCopy = (kept: string): string => kept;

export async function readBytes(uri: string): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}

export async function deleteLocalCopy(_documentId: string): Promise<void> {}

export async function deleteAllLocalCopies(): Promise<void> {}

export async function shareText(name: string, text: string, mimeType: string): Promise<void> {
    const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    link.click();
    URL.revokeObjectURL(url);
}
