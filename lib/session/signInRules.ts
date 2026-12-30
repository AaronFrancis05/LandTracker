import type { TextKey } from "@/i18n";

/** Supabase accepts 6. A longer one is harder to guess. */
export const PASSWORD_MIN = 8;
/** Supabase lets the project choose 6 to 10 digits. */
export const CODE_MIN = 6;
export const CODE_MAX = 10;

/** The address as it is saved, or null when it is not a full one. */
export function emailFrom(text: string): string | null {
    const address = text.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? address : null;
}

/** 9 digits after the first 0 in Uganda, and up to 15 anywhere. */
export const isFullPhone = (text: string) => /^\+?[\d\s()-]+$/.test(text) && /^\d{9,15}$/.test(text.replace(/\D/g, ""));

export interface AuthFailure {
    status?: number;
    code?: string;
    name?: string;
}

const texts: Partial<Record<string, TextKey>> = {
    invalid_credentials: "signIn.wrongPassword",
    otp_expired: "signIn.wrongCode",
    weak_password: "signIn.weakPassword",
    user_already_exists: "signIn.exists",
    email_exists: "signIn.exists",
    email_address_invalid: "signIn.emailWrong",
    signup_disabled: "signIn.closed",
    email_provider_disabled: "signIn.closed",
};

/** Plain words for what went wrong. Never the server's own text. */
export function failureText({ status, code, name }: AuthFailure): TextKey {
    if (name === "AuthRetryableFetchError" || status === 0) return "common.offline";
    if (status === 429) return "signIn.tooMany";
    return (code && texts[code]) || "signIn.failed";
}

/** The one-time code in the address that Google sends the person back to. */
export const codeIn = (address: string): string | null => /[?&]code=([^&#]+)/.exec(address)?.[1] ?? null;
