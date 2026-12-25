import { Platform } from "react-native";

/**
 * Where shared reports open. Needs the web version of the app to be hosted somewhere.
 * The token is after "#", so it is never sent to the web server or written in its logs.
 */
export function reportLink(token: string): string | null {
    const site = process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === "web" ? window.location.origin : "");
    return site ? `${site.replace(/\/+$/, "")}/r#${token}` : null;
}

export const tokenFromHash = (hash: string) => decodeURIComponent(hash.replace(/^#/, ""));
