import { shareText } from "./files";
import { today } from "./format";
import { documentUrl, unwrap } from "./remote";
import { supabase } from "./supabase";

const TABLES = ["profiles", "consents", "land_files", "check_results", "people", "documents", "events", "organisations", "listings", "listing_aerials", "messages", "visits", "plot_requests"] as const;
const PAGE = 1000;

/** Everything the server holds about the signed-in user. Row level security limits it to their own rows. */
export async function exportMyData(): Promise<Record<string, unknown>> {
    const result: Record<string, unknown> = { made_at: new Date().toISOString() };
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    result.account = { email: user?.email, phone: user?.user_metadata.share_phone as unknown, created_at: user?.created_at };
    for (const table of TABLES) result[table] = await readAll(table, "*");
    result.reports = await readAll("reports", "id,land_file_id,snapshot,created_at,expires_at,revoked_at");
    const documents = result.documents as { storage_path: string }[];
    result.document_links_valid_for_one_hour = await Promise.all(documents.map((doc) => documentUrl(doc.storage_path)));
    return result;
}

async function readAll(table: string, columns: string): Promise<unknown[]> {
    const rows: unknown[] = [];
    for (;;) {
        const page = unwrap(await supabase.from(table).select(columns).order("id").range(rows.length, rows.length + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
    }
}

/** Makes one file with everything and lets the person keep it or send it. */
export const downloadMyData = async () => shareText(`ttaka-${today()}.json`, JSON.stringify(await exportMyData(), null, 2), "application/json");
