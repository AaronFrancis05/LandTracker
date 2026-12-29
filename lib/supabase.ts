import { createClient } from "@supabase/supabase-js";

import "./session/webCrypto";
import { sessionStorage } from "./session/sessionStorage";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when .env is missing. The app still opens, and says that nobody can sign in. */
export const isBackendConfigured = Boolean(url && key);

const address = url || "http://localhost:54321";
const publicKey = key || "not-configured";

export const supabase = createClient(address, publicKey, {
    // "pkce" keeps a secret on the phone, so another app that catches the answer from Google cannot use it.
    auth: { storage: sessionStorage, persistSession: true, autoRefreshToken: isBackendConfigured, detectSessionInUrl: false, flowType: "pkce" },
});

/** Remembers nobody. For a new password: the person is signed in only after the password is saved. */
export const forgetfulClient = () => createClient(address, publicKey, { auth: { storageKey: "ttaka-new-password", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

/** The ways to sign in that are switched on in the Supabase dashboard. */
export async function signInWays(): Promise<{ google: boolean; apple: boolean }> {
    const answer = await fetch(`${address}/auth/v1/settings`, { headers: { apikey: publicKey } });
    if (!answer.ok) throw new Error(String(answer.status));
    const { external } = (await answer.json()) as { external?: Partial<Record<string, boolean>> };
    return { google: external?.google === true, apple: external?.apple === true };
}
