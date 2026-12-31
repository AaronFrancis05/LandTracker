import { notify } from "../../i18n/notify.ts";

// Used by the functions on the server. Nothing in here may need the phone.

export interface Waiting {
    kind: string;
    about: string | null;
    land: string | null;
    devices: { token: string; platform: string }[] | null;
}

/** One message for Firebase. The app on the phone shows it, so a tap always reaches the app with the kind and the id. */
export function firebaseMessage({ kind, about, land }: Omit<Waiting, "devices">, token: string) {
    const title = notify[`notify.${kind}` as keyof typeof notify];
    if (!title) return null;
    const call = kind === "call" || kind === "call_me";
    return {
        message: {
            token,
            data: { title, message: notify["notify.open"], channelId: call ? "calls" : "news", body: JSON.stringify({ kind, about, land }) },
            // A call is only useful now. Anything else can wait for a day until the phone has internet.
            android: { priority: "high", ttl: call ? "300s" : "86400s" },
        },
    };
}

/** A mobile number in Uganda as +256 and nine digits. Null when it is not one. Only these can get a text from Ttaka. */
export function ugandaMobile(typed: string): string | null {
    const digits = typed.replace(/[\s().-]/g, "");
    const found = /^(?:\+?256|0)(7\d{8})$/.exec(digits);
    return found ? `+256${found[1]}` : null;
}

export type TextPage = "agree" | "visit";
/** The words are fixed, so nobody can send words of their own from the number of Ttaka. */
export const textWords = (page: TextPage, link: string) => notify[`text.${page}`].replace("{link}", link);
