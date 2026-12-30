import { TurboModuleRegistry } from "react-native";

import { t } from "@/i18n";
import type { GoogleAnswer } from "./googleWindow";

/** The "Web application" client, the same one as in Supabase. It is public. The Android client is only known to Google. */
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** What Android calls "no internet". */
const NETWORK_ERROR = "7";

/**
 * Android's own window with the Google accounts on this phone.
 * "unavailable" in Expo Go, on a phone without Google Play, and while the Android client is not set up at Google.
 */
export async function askGoogle(): Promise<GoogleAnswer> {
    // The package stops the app when its Android part is missing, so it is loaded only after this.
    if (!webClientId || !TurboModuleRegistry.get("RNGoogleSignin")) return { is: "unavailable" };
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the tests cannot load it with import()
    const { GoogleSignin } = require("@react-native-google-signin/google-signin") as typeof import("@react-native-google-signin/google-signin");
    try {
        GoogleSignin.configure({ webClientId });
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: false });
        // Forget the last choice, so that people who share a phone can always choose.
        await GoogleSignin.signOut();
        const answer = await GoogleSignin.signIn();
        if (answer.type === "cancelled") return { is: "closed" };
        const token = answer.data.idToken;
        return token ? { is: "token", token } : { is: "unavailable" };
    } catch (error) {
        if (error instanceof Error && "code" in error && error.code === NETWORK_ERROR) throw new Error(t("common.offline"));
        return { is: "unavailable" };
    }
}
