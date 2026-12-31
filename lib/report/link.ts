import { Platform } from "react-native";

/** r: a shared report. agree: somebody who must agree to a sale. visit: a helper who goes to the land. land: a listing for everyone. */
export type LinkPage = "r" | "agree" | "visit" | "land";

/**
 * Where links open. Needs the web version of the app to be hosted somewhere.
 * The token is after "#", so it is never sent to the web server or written in its logs.
 */
export function webLink(page: LinkPage, token: string): string | null {
    const site = process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === "web" ? window.location.origin : "");
    return site ? `${site.replace(/\/+$/, "")}/${page}#${token}` : null;
}
export const reportLink = (token: string) => webLink("r", token);

export const tokenFromHash = (hash: string) => decodeURIComponent(hash.replace(/^#/, ""));

/** The token of the page that is open now. Empty when there is none. */
export const openToken = () => (typeof window === "undefined" ? "" : tokenFromHash(window.location?.hash ?? ""));
