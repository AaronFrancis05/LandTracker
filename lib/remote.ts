import { deleteLocalCopy, readBytes } from "./files";
import { TemporaryError, type Remote } from "./store/sync";
import type { CheckResult, LandDocument, LandFile, Person } from "./store/types";
import { supabase } from "./supabase";

const BUCKET = "land-documents";
const PAGE = 1000;

const FILE_COLUMNS =
    "id,title,tenure,interest,district,county,subcounty,parish,village,block,plot,volume,folio,size_m2,latitude,longitude,content_version,created_at,archived_at";
const CHECK_COLUMNS = "land_file_id,check_id,status,note,reason,checked_by_name,checked_on,rule_version,version";
const PERSON_COLUMNS = "id,land_file_id,name,relation,phone,note";
const DOCUMENT_COLUMNS =
    "id,land_file_id,check_id,kind,storage_path,sha256,mime_type,issued_on,captured_in_app,captured_latitude,captured_longitude,created_at";

/** No answer, an expired session, or a busy server: worth trying again. */
const isTemporary = (status: number) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;

export interface ApiResult<T> {
    data: T;
    error: { message: string; code?: string } | null;
    status: number;
}

/** Turns a Supabase answer into a value or an error. */
export function unwrap<T>({ data, error, status }: ApiResult<T>): NonNullable<T> {
    if (error) throw isTemporary(status) ? new TemporaryError(error.message) : new Error(error.message);
    return data as NonNullable<T>;
}

function storageFailure(error: Error & { status?: number; statusCode?: string | number }): Error {
    const status = Number(error.status ?? error.statusCode ?? 0) || 0;
    return isTemporary(status) ? new TemporaryError(error.message) : error;
}

async function readAll<T>(table: string, columns: string, order: string): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
        const page = unwrap(await supabase.from(table).select(columns).order(order).range(rows.length, rows.length + PAGE - 1));
        rows.push(...(page as T[]));
        if (page.length < PAGE) return rows;
    }
}

async function removeStored(paths: string[]) {
    if (paths.length === 0) return;
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) throw storageFailure(error);
}

export const remote: Remote = {
    async saveFile(file: LandFile) {
        unwrap(await supabase.from("land_files").upsert(file));
    },
    async deleteFile(id, paths) {
        unwrap(await supabase.from("land_files").delete().eq("id", id));
        await removeStored(paths);
    },
    async saveCheck(check: CheckResult) {
        const answer = unwrap(
            await supabase.rpc("save_check", {
                p_land_file_id: check.land_file_id,
                p_check_id: check.check_id,
                p_status: check.status,
                p_note: check.note,
                p_reason: check.reason,
                p_checked_by_name: check.checked_by_name,
                p_checked_on: check.checked_on,
                p_rule_version: check.rule_version,
                p_base_version: check.version,
            }),
        ) as { conflict: boolean; row: CheckResult & { id?: string; updated_at?: string } };
        const { id: _id, updated_at: _updated, ...row } = answer.row;
        return { conflict: answer.conflict, row };
    },
    async savePerson(person: Person) {
        unwrap(await supabase.from("people").upsert(person));
    },
    async deletePerson(id) {
        unwrap(await supabase.from("people").delete().eq("id", id));
    },
    async saveDocument({ local_uri: localUri, ...doc }: LandDocument) {
        if (localUri) {
            const { error } = await supabase.storage
                .from(BUCKET)
                .upload(doc.storage_path, await readBytes(localUri), { contentType: doc.mime_type });
            // "Already exists" means an earlier try got through before the connection dropped.
            if (error && !/exists|duplicate/i.test(error.message)) throw storageFailure(error);
        }
        const inserted = await supabase.from("documents").insert(doc);
        if (inserted.error?.code !== "23505") return void unwrap(inserted);
        unwrap(await supabase.from("documents").update({ issued_on: doc.issued_on }).eq("id", doc.id));
    },
    async deleteDocument(id, paths) {
        // The row goes first. That pauses any listing that relies on it, and only then may the file go.
        unwrap(await supabase.from("documents").delete().eq("id", id));
        await removeStored(paths);
        await deleteLocalCopy(id);
    },
    async pull() {
        const [files, checks, people, documents] = await Promise.all([
            readAll<LandFile>("land_files", FILE_COLUMNS, "id"),
            readAll<CheckResult>("check_results", CHECK_COLUMNS, "id"),
            readAll<Person>("people", PERSON_COLUMNS, "id"),
            readAll<LandDocument>("documents", DOCUMENT_COLUMNS, "id"),
        ]);
        return { files, checks, people, documents };
    },
};

/** A link to a stored photo or PDF that works for one hour. */
export async function documentUrl(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error) throw storageFailure(error);
    return data.signedUrl;
}
