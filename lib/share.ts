import { Platform, Share } from "react-native";

import { t } from "@/i18n";

import { webLink, type LinkPage } from "./report/link";

/** Gives the words to the phone's own way to share. In a browser without one they are copied. True when they were only copied. */
export async function shareWords(message: string): Promise<boolean> {
    if (Platform.OS === "web" && !navigator.share) {
        await navigator.clipboard.writeText(message);
        return true;
    }
    await Share.share({ message });
    return false;
}

/** A link that somebody else can open. Says so when Ttaka has no web address yet, before anything is made. */
export function needLink(page: LinkPage, token: string): string {
    const link = webLink(page, token);
    if (!link) throw new Error(t("link.noAddress"));
    return link;
}
