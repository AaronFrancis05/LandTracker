import type { KeyValueStore } from "./kv";
import type { CheckResult, LandDocument, LandFile, Person, ServerRows } from "./types";

/**
 * The phone's own copy of the user's land files. Every change is written here first,
 * together with a note in the outbox, so work done without internet is never lost.
 * Outbox notes point to a row, so many edits to one row become one upload.
 */
export interface OutboxEntry {
    op: "save" | "delete";
    /** Changes on every edit, so an edit made during an upload is not mistaken for uploaded. */
    revision: number;
    /** Set when the server refused the change. It stays here until the user retries or edits. */
    error?: string;
    /** For deletes: stored files to remove. */
    paths?: string[];
}

type Change = [key: string, value: unknown];

const OUTBOX = "outbox:";
/** The setting that holds what was typed in a form and not saved yet. See lib/useDraft.ts. */
export const DRAFT = "draft:";
export const fileKey = (id: string) => `file:${id}`;
export const checkKey = (fileId: string, checkId: string) => `check:${fileId}:${checkId}`;
export const personKey = (person: Pick<Person, "land_file_id" | "id">) => `person:${person.land_file_id}:${person.id}`;
export const documentKey = (doc: Pick<LandDocument, "land_file_id" | "id">) => `doc:${doc.land_file_id}:${doc.id}`;

const byCreated = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);

/** What screens read from. */
export class LandView {
    constructor(protected readonly data: Map<string, unknown>) {}

    private rows<T>(prefix: string): T[] {
        return [...this.data].filter(([key]) => key.startsWith(prefix)).map(([, value]) => value as T);
    }
    get<T>(key: string): T | undefined {
        return this.data.get(key) as T | undefined;
    }
    files(): LandFile[] {
        return this.rows<LandFile>("file:").sort(byCreated);
    }
    file(id: string): LandFile | undefined {
        return this.get<LandFile>(fileKey(id));
    }
    checks(fileId: string): CheckResult[] {
        return this.rows<CheckResult>(`check:${fileId}:`);
    }
    check(fileId: string, checkId: string): CheckResult | undefined {
        return this.get<CheckResult>(checkKey(fileId, checkId));
    }
    people(fileId: string): Person[] {
        return this.rows<Person>(`person:${fileId}:`);
    }
    documents(fileId: string): LandDocument[] {
        return this.rows<LandDocument>(`doc:${fileId}:`).sort(byCreated);
    }
    outbox(): Map<string, OutboxEntry> {
        const entries = [...this.data].filter(([key]) => key.startsWith(OUTBOX));
        return new Map(entries.map(([key, value]) => [key.slice(OUTBOX.length), value as OutboxEntry]));
    }
    /** Small settings, such as the signed-in user and the consent version. */
    meta<T>(name: string): T | undefined {
        return this.get<T>(`meta:${name}`);
    }
}

export class LandStore extends LandView {
    /**
     * Replaced on every change. Screens must read from this and not from the store itself:
     * React Compiler reuses earlier results for as long as it is given the same object.
     */
    view = new LandView(this.data);
    private listeners = new Set<() => void>();
    private revision = 0;

    private constructor(private disk: KeyValueStore) {
        super(new Map());
    }

    static async open(disk: KeyValueStore): Promise<LandStore> {
        const store = new LandStore(disk);
        for (const [key, value] of await disk.all()) store.data.set(key, JSON.parse(value));
        for (const entry of store.outbox().values()) store.revision = Math.max(store.revision, entry.revision);
        return store;
    }

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    // ------------------------------------------------------------ writing

    private queueTail: Promise<void> = Promise.resolve();

    /**
     * One change at a time, each worked out from the result of the one before.
     * The disk is written before memory, so the screen never shows something that was not saved.
     */
    private write(compute: () => Change[]): Promise<void> {
        const run = this.queueTail.then(() => this.apply(compute()));
        this.queueTail = run.catch(() => undefined);
        return run;
    }

    private async apply(changes: Change[]): Promise<void> {
        if (changes.length === 0) return;
        await this.disk.write(changes.map(([key, value]) => [key, value === null ? null : JSON.stringify(value)]));
        for (const [key, value] of changes) {
            if (value === null) this.data.delete(key);
            else this.data.set(key, value);
        }
        this.view = new LandView(this.data);
        this.listeners.forEach((listener) => listener());
    }

    private queue(key: string, op: OutboxEntry["op"], paths?: string[]): Change {
        this.revision += 1;
        return [OUTBOX + key, { op, revision: this.revision, ...(paths ? { paths } : {}) }];
    }

    saveFile(file: LandFile) {
        return this.write(() => [[fileKey(file.id), file], this.queue(fileKey(file.id), "save")]);
    }

    saveCheck(check: Omit<CheckResult, "version" | "conflict">) {
        const key = checkKey(check.land_file_id, check.check_id);
        return this.write(() => {
            const known = this.get<CheckResult>(key);
            // While a conflict is open, only the user's choice is sent.
            if (known?.conflict) return [[key, { ...check, version: known.version, conflict: known.conflict }]];
            return [[key, { ...check, version: known?.version ?? 0 }], this.queue(key, "save")];
        });
    }

    /** "mine" is sent again on top of the other answer; "theirs" replaces this phone's answer. */
    resolveConflict(fileId: string, checkId: string, keep: "mine" | "theirs") {
        const key = checkKey(fileId, checkId);
        return this.write(() => {
            const row = this.get<CheckResult>(key);
            if (!row?.conflict) return [];
            const { conflict, ...mine } = row;
            if (keep === "theirs") return [[key, conflict], [OUTBOX + key, null]];
            return [[key, { ...mine, version: conflict.version }], this.queue(key, "save")];
        });
    }

    savePerson(person: Person) {
        return this.write(() => [[personKey(person), person], this.queue(personKey(person), "save")]);
    }

    removePerson(person: Person) {
        return this.write(() => [[personKey(person), null], this.queue(personKey(person), "delete")]);
    }

    saveDocument(doc: LandDocument) {
        return this.write(() => [[documentKey(doc), doc], this.queue(documentKey(doc), "save")]);
    }

    removeDocument(doc: LandDocument) {
        return this.write(() => [[documentKey(doc), null], this.queue(documentKey(doc), "delete", [doc.storage_path])]);
    }

    removeFile(id: string) {
        return this.write(() => {
            const paths = this.documents(id).map((doc) => doc.storage_path);
            const childKeys = [...this.data.keys()].filter((key) => {
                const row = key.startsWith(OUTBOX) ? key.slice(OUTBOX.length) : key;
                // What was typed about this land and not saved goes too.
                return key.startsWith(`meta:${DRAFT}${id}:`) || ["check", "person", "doc"].some((kind) => row.startsWith(`${kind}:${id}:`));
            });
            const removals = childKeys.map((key): Change => [key, null]);
            return [...removals, [fileKey(id), null], this.queue(fileKey(id), "delete", paths)];
        });
    }

    setMeta(name: string, value: unknown) {
        return this.write(() => [[`meta:${name}`, value]]);
    }

    /** Used at sign-out and when another person signs in. */
    clear() {
        return this.write(() => [...this.data.keys()].map((key) => [key, null]));
    }

    // ------------------------------------------------------------ used by sync

    /** The row was accepted. Forget the outbox note, unless the row was edited during the upload. */
    markSent(key: string, revision: number, row?: unknown) {
        return this.write(() => {
            const current = this.get<OutboxEntry>(OUTBOX + key);
            const stillHere = this.data.has(key);
            if (current === undefined || current.revision === revision) {
                return row !== undefined && stillHere ? [[OUTBOX + key, null], [key, row]] : [[OUTBOX + key, null]];
            }
            if (key.startsWith("check:") && row !== undefined && stillHere) {
                const newer = this.get<CheckResult>(key);
                return [[key, { ...newer, version: (row as CheckResult).version }]];
            }
            return [];
        });
    }

    markConflict(key: string, theirs: CheckResult) {
        return this.write(() => {
            const mine = this.get<CheckResult>(key);
            return mine ? [[key, { ...mine, conflict: theirs }], [OUTBOX + key, null]] : [];
        });
    }

    markFailed(key: string, error: string) {
        return this.write(() => {
            const entry = this.get<OutboxEntry>(OUTBOX + key);
            return entry ? [[OUTBOX + key, { ...entry, error }]] : [];
        });
    }

    retryFailed() {
        return this.write(() =>
            [...this.outbox()]
                .filter(([, entry]) => entry.error)
                .map(([key, { error: _error, ...entry }]): Change => [OUTBOX + key, entry]),
        );
    }

    /** Takes the server's rows, except where this phone has changes that are not sent or not settled. */
    mergeServerRows(server: ServerRows) {
        return this.write(() => {
            const incoming = new Map<string, unknown>([
                ...server.files.map((row): Change => [fileKey(row.id), row]),
                ...server.checks.map((row): Change => [checkKey(row.land_file_id, row.check_id), row]),
                ...server.people.map((row): Change => [personKey(row), row]),
                ...server.documents.map((row): Change => {
                    const localUri = this.get<LandDocument>(documentKey(row))?.local_uri;
                    return [documentKey(row), localUri ? { ...row, local_uri: localUri } : row];
                }),
            ]);
            const outbox = this.outbox();
            const keepLocal = (key: string) => outbox.has(key) || Boolean(this.get<CheckResult>(key)?.conflict);
            const fileIsGoing = (key: string) => outbox.get(fileKey(key.split(":")[1] ?? ""))?.op === "delete";
            const updates = [...incoming].filter(([key]) => !keepLocal(key) && !fileIsGoing(key));
            const removals = [...this.data.keys()]
                .filter((key) => /^(file|check|person|doc):/.test(key) && !incoming.has(key) && !keepLocal(key))
                .map((key): Change => [key, null]);
            return [...updates, ...removals];
        });
    }
}
