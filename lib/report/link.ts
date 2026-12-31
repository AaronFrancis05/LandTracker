import type { Href } from "expo-router";
import { Platform } from "react-native";

/** r: a shared report. agree: somebody who must agree to a sale. visit: a helper who goes to the land. land: a listing. */
export type LinkPage = "r" | "agree" | "visit" | "land";

/**
 * The links that people send. The web page behind them only opens the app, where the person has an account.
 * The token is after "#", so it is never sent to the web server or written in its logs.
 */
export function webLink(page: LinkPage, token: string): string | null {
    const site = process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === "web" ? window.location.origin : "");
    return site ? `${site.replace(/\/+$/, "")}/${page}#${token}` : null;
}
export const reportLink = (token: string) => webLink("r", token);

const LINK = /(?:^|\/)(r|agree|visit|land)\/?#([\w-]{16,100})$/;

/** The page in the app for a link that somebody sent. Null for every other address. */
export function pageForLink(url: string): Href | null {
    const found = LINK.exec(url);
    const page = found?.[1];
    const token = found?.[2];
    if (!page || !token) return null;
    if (page === "land") return { pathname: "/listing/[id]", params: { id: token } };
    return { pathname: page === "r" ? "/r" : page === "agree" ? "/agree" : "/visit", params: { link: token } };
}

/** What the database says about a link. The first account that opens it takes it, and it works for nobody else. */
export type Taken = { id: string } | { refused: Refused } | null;
export const REFUSED = ["own", "taken", "side", "twice"] as const;
export type Refused = (typeof REFUSED)[number];
