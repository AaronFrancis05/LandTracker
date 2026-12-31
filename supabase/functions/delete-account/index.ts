// Deletes the signed-in user's stored files, then the account. Every table row goes with the account.
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return reply(405, { error: "Use POST" });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
        auth: { persistSession: false },
    });
    const token = request.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return reply(401, { error: "Not signed in" });
    const userId = data.user.id;

    // Folders are named after the user, except listing photos (the listing), helper files (the request or the helper) and visit photos (the visit).
    const listings = await admin.from("listings").select("id").eq("seller_id", userId);
    if (listings.error) return reply(500, { error: "Some files could not be deleted. Please try again." });
    const folders = [userId, ...listings.data.map((listing) => listing.id as string)];
    const requests = await admin.from("helper_requests").select("id").eq("asker_id", userId);
    const grants = await admin.from("helper_grants").select("id, visit_tasks(folder)").eq("owner_id", userId);
    // PGRST205: this database does not have the tables for helpers yet, so there are no such files.
    for (const { error } of [requests, grants]) if (error && error.code !== "PGRST205") return reply(500, { error: "Some files could not be deleted. Please try again." });
    for (const request of requests.data ?? []) folders.push(request.id as string);
    for (const grant of grants.data ?? []) folders.push(grant.id as string, ...(grant.visit_tasks as { folder: string }[]).map((visit) => visit.folder));

    // Files first: if this fails, the account still exists and the user can try again.
    for (const { id: bucket } of (await admin.storage.listBuckets()).data ?? []) {
        const store = admin.storage.from(bucket);
        const removeFolder = async (folder: string): Promise<void> => {
            for (;;) {
                const listed = await store.list(folder, { limit: 100 });
                if (listed.error) throw listed.error;
                if (listed.data.length === 0) return;
                const files = listed.data.filter((item) => item.id !== null).map((item) => `${folder}/${item.name}`);
                for (const item of listed.data) if (item.id === null) await removeFolder(`${folder}/${item.name}`);
                if (files.length === 0) return;
                const removed = await store.remove(files);
                if (removed.error) throw removed.error;
            }
        };
        try {
            for (const folder of folders) await removeFolder(folder);
        } catch {
            return reply(500, { error: "Some files could not be deleted. Please try again." });
        }
    }

    const deleted = await admin.auth.admin.deleteUser(userId);
    if (deleted.error) return reply(500, { error: "The account could not be deleted. Please try again." });
    return reply(200, { deleted: true });
});
