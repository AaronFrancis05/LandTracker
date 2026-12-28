import type { LandStore } from "./landStore";
import type { CheckResult, LandDocument, LandFile, Person, ServerRows } from "./types";

/** No connection, or the server is busy. Try again later; nothing is wrong with the change. */
export class TemporaryError extends Error {}

export interface Remote {
    saveFile(file: LandFile): Promise<void>;
    deleteFile(id: string, paths: string[]): Promise<void>;
    saveCheck(check: CheckResult): Promise<{ conflict: boolean; row: CheckResult }>;
    savePerson(person: Person): Promise<void>;
    deletePerson(id: string): Promise<void>;
    saveDocument(doc: LandDocument): Promise<void>;
    deleteDocument(id: string, paths: string[]): Promise<void>;
    pull(): Promise<ServerRows>;
}

/** Set after everything was brought to this phone for the first time. Cleared at sign-out with the rest. */
export const DOWNLOADED = "downloaded";

export type SyncOutcome = "done" | "offline" | "some_failed";

/** Files first, because the server refuses parts of a file it does not know. */
const rank = (key: string) => (key.startsWith("file:") ? 0 : 1);

async function send(store: LandStore, remote: Remote, key: string): Promise<void> {
    const entry = store.outbox().get(key);
    if (!entry) return;
    const [kind, fileId = "", rowId = ""] = key.split(":");

    if (entry.op === "delete") {
        const paths = entry.paths ?? [];
        if (kind === "file") await remote.deleteFile(fileId, paths);
        else if (kind === "person") await remote.deletePerson(rowId);
        else await remote.deleteDocument(rowId, paths);
        return store.markSent(key, entry.revision);
    }

    if (kind === "check") {
        const check = store.get<CheckResult>(key);
        if (!check) return store.markSent(key, entry.revision);
        const { conflict, row } = await remote.saveCheck(check);
        return conflict ? store.markConflict(key, row) : store.markSent(key, entry.revision, row);
    }
    const row = store.get<LandFile | Person | LandDocument>(key);
    if (!row) return store.markSent(key, entry.revision);
    if (kind === "file") await remote.saveFile(row as LandFile);
    else if (kind === "person") await remote.savePerson(row as Person);
    else await remote.saveDocument(row as LandDocument);
    return store.markSent(key, entry.revision);
}

export async function sync(store: LandStore, remote: Remote): Promise<SyncOutcome> {
    const waiting = [...store.outbox()].filter(([, entry]) => !entry.error).map(([key]) => key);
    waiting.sort((a, b) => rank(a) - rank(b));
    try {
        for (const key of waiting) {
            try {
                await send(store, remote, key);
            } catch (error) {
                if (error instanceof TemporaryError) throw error;
                await store.markFailed(key, error instanceof Error ? error.message : String(error));
            }
        }
        await store.mergeServerRows(await remote.pull());
        // Until this is there, "no land files" only means that they have not arrived yet.
        if (!store.meta(DOWNLOADED)) await store.setMeta(DOWNLOADED, true);
    } catch (error) {
        if (error instanceof TemporaryError) return "offline";
        throw error;
    }
    return [...store.outbox().values()].some((entry) => entry.error) ? "some_failed" : "done";
}
