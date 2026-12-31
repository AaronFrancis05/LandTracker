// Version 2: sends a link by text message through Africa's Talking. Off until app_settings.texts_enabled is on and the keys are there.
// The link is made with the rights of whoever asks, the words are fixed, and the phone number is used once and never kept.
import { createClient } from "npm:@supabase/supabase-js@2";
import { textWords, ugandaMobile, type TextPage } from "../../../lib/notify/message.ts";

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
const LINKS: Record<TextPage, string> = { agree: "ask_must_agree", visit: "new_task_link" };
const isPage = (page: unknown): page is TextPage => page === "agree" || page === "visit";
/** What the database refuses comes with words for people. Anything else stays in the log. */
const WRITTEN = new Set(["42501", "23514", "P0002"]);

Deno.serve(async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return reply(405, {});
    const username = Deno.env.get("AT_USERNAME");
    const apiKey = Deno.env.get("AT_API_KEY");
    const site = Deno.env.get("WEB_URL")?.replace(/\/+$/, "");
    if (!username || !apiKey || !site) return reply(503, {});

    const { page, id, phone } = await request.json().catch(() => ({}));
    const number = typeof phone === "string" ? ugandaMobile(phone) : null;
    if (!isPage(page) || typeof id !== "string" || !number) return reply(400, {});

    const asker = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        auth: { persistSession: false },
        global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } },
    });
    // Counted before it is sent, so an error can never be used to send without a limit.
    const counted = await asker.rpc("count_text");
    const made = counted.error ? counted : await asker.rpc(LINKS[page], { p_id: id });
    if (made.error) {
        console.error(made.error.code);
        return reply(400, WRITTEN.has(made.error.code) ? { say: made.error.message } : {});
    }
    const sender = Deno.env.get("AT_SENDER_ID");
    const answer = await fetch("https://api.africastalking.com/version1/messaging/bulk", {
        method: "POST",
        headers: { apiKey, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ username, message: textWords(page, `${site}/${page}#${made.data}`), phoneNumbers: [number], ...(sender ? { senderId: sender } : {}) }),
    }).catch(() => null);
    const result = answer?.ok ? await answer.json().catch(() => null) : null;
    const code = result?.SMSMessageData?.Recipients?.[0]?.statusCode as number | undefined;
    // 100 to 102: they took it. The number itself is never written in the log.
    if (code && code >= 100 && code <= 102) return reply(200, { sent: true });
    console.error(`Not sent: ${answer?.status ?? "no answer"} ${code ?? ""}`);
    return reply(502, {});
});
