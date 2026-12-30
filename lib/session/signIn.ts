import type { SupabaseClient } from "@supabase/supabase-js";
import { AppleAuthenticationScope, signInAsync } from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { openAuthSessionAsync } from "expo-web-browser";

import { t } from "@/i18n";
import { forgetfulClient, supabase } from "@/lib/supabase";
import { askGoogle } from "./googleWindow";
import { codeIn, failureText, type AuthFailure } from "./signInRules";

/** Whoever is signed in arrives through AppProvider, which follows the session. */

function check(error: AuthFailure | null): void {
    if (error) throw new Error(t(failureText(error)));
}

/** "code" when the person must first confirm the email with a code. */
export type Outcome = "in" | "code";

export async function createAccount(email: string, password: string): Promise<Outcome> {
    const { data, error } = await supabase.auth.signUp({ email, password });
    check(error);
    return data.session ? "in" : "code";
}

export async function enter(email: string, password: string): Promise<Outcome> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error?.code !== "email_not_confirmed") {
        check(error);
        return "in";
    }
    await sendConfirmCode(email);
    return "code";
}

export async function sendConfirmCode(email: string): Promise<void> {
    check((await supabase.auth.resend({ type: "signup", email })).error);
}

export async function confirmEmail(email: string, code: string): Promise<void> {
    check((await supabase.auth.verifyOtp({ email, token: code, type: "email" })).error);
}

export async function sendPasswordCode(email: string): Promise<void> {
    check((await forgetfulClient().auth.resetPasswordForEmail(email)).error);
}

/** A code works once. It is kept here, so a refused password can be changed without a new code. */
let accepted: { email: string; code: string; client: SupabaseClient } | null = null;

export async function choosePassword(email: string, code: string, password: string): Promise<void> {
    if (accepted?.email !== email || accepted.code !== code) {
        const client = forgetfulClient();
        check((await client.auth.verifyOtp({ email, token: code, type: "recovery" })).error);
        accepted = { email, code, client };
    }
    const { client } = accepted;
    const { error } = await client.auth.updateUser({ password });
    // The person wrote the password they already had, so it works.
    if (error?.code !== "same_password") check(error);
    const { data } = await client.auth.getSession();
    if (!data.session) throw new Error(t("signIn.failed"));
    check((await supabase.auth.setSession(data.session)).error);
    accepted = null;
}

/** For someone who is signed in. False when the password they have now is wrong. */
export async function changePassword(email: string, now: string, next: string): Promise<boolean> {
    const client = forgetfulClient();
    const known = await client.auth.signInWithPassword({ email, password: now });
    if (known.error?.code === "invalid_credentials") return false;
    check(known.error);
    // Saved with the person's own sign-in, so this phone stays signed in.
    const { error } = await supabase.auth.updateUser({ password: next, current_password: now });
    check(error);
    return true;
}

/** Kept with the sign-in, where only the person can read it. Null takes it away. */
export async function savePhone(phone: string | null): Promise<void> {
    check((await supabase.auth.updateUser({ data: { share_phone: phone } })).error);
}

/** Android can give the same answer from Google twice: to the page that waits, and as a link that opens the app. */
let last: { code: string; done: Promise<void> } | null = null;

export function finishGoogle(code: string): Promise<void> {
    if (last?.code !== code) last = { code, done: supabase.auth.exchangeCodeForSession(code).then(({ error }) => check(error)) };
    return last.done;
}

/** False when the person closed it. The web page is for when Android's own window cannot be used. */
export async function enterWithGoogle(): Promise<boolean> {
    const answer = await askGoogle();
    if (answer.is === "closed") return false;
    if (answer.is === "unavailable") return enterOnGooglePage();
    check((await supabase.auth.signInWithIdToken({ provider: "google", token: answer.token })).error);
    return true;
}

/** The answer comes back to the sign-in page, also when the phone closed the app meanwhile. */
async function enterOnGooglePage(): Promise<boolean> {
    const redirectTo = createURL("sign-in");
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } } });
    check(error);
    if (!data.url) throw new Error(t("signIn.failed"));
    const result = await openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== "success") return false;
    const code = codeIn(result.url);
    if (!code) throw new Error(t("signIn.failed"));
    await finishGoogle(code);
    return true;
}

const cancelled = (error: unknown) => error instanceof Error && "code" in error && error.code === "ERR_REQUEST_CANCELED";

/** False when the person closed Apple's sheet. We ask for the email only, not the name. */
export async function enterWithApple(): Promise<boolean> {
    // Apple puts the scrambled word in its answer, and Supabase compares it with the plain one.
    const nonce = randomUUID();
    const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
    let token: string | null;
    try {
        token = (await signInAsync({ requestedScopes: [AppleAuthenticationScope.EMAIL], nonce: hashed })).identityToken;
    } catch (error) {
        if (cancelled(error)) return false;
        throw new Error(t("signIn.failed"));
    }
    if (!token) throw new Error(t("signIn.failed"));
    check((await supabase.auth.signInWithIdToken({ provider: "apple", token, nonce })).error);
    return true;
}
