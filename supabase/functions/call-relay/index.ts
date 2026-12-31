// Gives the two sides of one video call a pass for the relay, for when their networks cannot reach each other directly.
// The relay passes the call on without being able to see or hear it. Without the keys the call is tried directly.
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
/** Longer than any visit, in seconds. */
const PASS_SECONDS = 7200;

interface IceServer {
    urls: string | string[];
    username?: string;
    credential?: string;
}

Deno.serve(async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return reply(405, {});
    const { p_token, p_task_id } = await request.json().catch(() => ({}));
    const asker = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        auth: { persistSession: false },
        global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } },
    });
    // The relay costs money, so only a call that the owner allowed gets a pass.
    const { data: allowed } = await asker.rpc("can_call", { p_token: typeof p_token === "string" ? p_token : null, p_task_id: typeof p_task_id === "string" ? p_task_id : null });
    if (allowed !== true) return reply(403, { iceServers: [] });

    const id = Deno.env.get("TURN_KEY_ID");
    const key = Deno.env.get("TURN_KEY_API_TOKEN");
    if (!id || !key) return reply(200, { iceServers: [] });
    const answer = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: PASS_SECONDS }),
    }).catch(() => null);
    if (!answer?.ok) {
        console.error(`No pass for the relay: ${answer?.status ?? "no answer"}`);
        return reply(200, { iceServers: [] });
    }
    const { iceServers } = (await answer.json()) as { iceServers: IceServer | IceServer[] };
    // Browsers block port 53, and trying it only makes the call start later.
    const usable = [iceServers].flat().map((server) => ({ ...server, urls: [server.urls].flat().filter((url) => !url.includes(":53?") && !url.endsWith(":53")) }));
    return reply(200, { iceServers: usable.filter((server) => server.urls.length > 0) });
});
