// Sends the notifications that wait in the database to the phones. The database calls it when something was added.
// It takes nothing from whoever calls it, so calling it can only send what waits anyway. Without the Firebase key it does nothing.
import { createClient } from "npm:@supabase/supabase-js@2";
import { firebaseMessage, type Waiting } from "../../../lib/notify/message.ts";

interface ServiceAccount {
    project_id: string;
    client_email: string;
    private_key: string;
}
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const GOOGLE = "https://oauth2.googleapis.com/token";

const safe64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const words64 = (value: unknown) => safe64(new TextEncoder().encode(JSON.stringify(value)));

/** Google gives a pass for one hour in exchange for words signed with the key. */
async function pass({ client_email, private_key }: ServiceAccount): Promise<string> {
    const der = Uint8Array.from(atob(private_key.replace(/-----[^-]+-----|\s/g, "")), (letter) => letter.charCodeAt(0));
    const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
    const now = Math.floor(Date.now() / 1000);
    const words = `${words64({ alg: "RS256", typ: "JWT" })}.${words64({ iss: client_email, scope: SCOPE, aud: GOOGLE, iat: now, exp: now + 3600 })}`;
    const signed = safe64(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(words))));
    const answer = await fetch(GOOGLE, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${words}.${signed}` }) });
    if (!answer.ok) throw new Error(`Google gave no pass: ${answer.status}`);
    return (await answer.json()).access_token;
}

Deno.serve(async () => {
    const secret = Deno.env.get("FCM_SERVICE_ACCOUNT");
    if (!secret) return Response.json({ sent: 0 });
    const account = JSON.parse(secret) as ServiceAccount;
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    // Asked for before anything is taken, so nothing is lost when Google says no.
    const access = await pass(account).catch((error: Error) => (console.error(error.message), null));
    if (!access) return Response.json({ sent: 0 }, { status: 502 });

    let sent = 0;
    const gone: string[] = [];
    for (let round = 0; round < 10; round++) {
        const { data, error } = await admin.rpc("take_notifications");
        if (error) console.error(error.message);
        const waiting = (data ?? []) as Waiting[];
        if (waiting.length === 0) break;
        const all = waiting.flatMap((one) => (one.devices ?? []).map(({ token }) => ({ token, body: firebaseMessage(one, token) })));
        await Promise.all(
            all.map(async ({ token, body }) => {
                if (!body) return;
                const answer = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                }).catch(() => null);
                if (answer?.ok) sent++;
                // The app is not on that phone any more.
                else if (answer?.status === 404) gone.push(token);
                else console.error(`Not sent: ${answer?.status ?? "no answer"}`);
                await answer?.body?.cancel();
            }),
        );
    }
    if (gone.length > 0) await admin.rpc("forget_devices", { p_tokens: gone });
    return Response.json({ sent });
});
