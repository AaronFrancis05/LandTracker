/** Change the version whenever the meaning changes. Everyone is then asked again. */
export const CONSENT_VERSION = "2026-12-24";

/** An advocate must review this text before the pilot. */
export const consentPoints = {
    en: [
        "We store what you add to your land files: details of the land, photos, documents, and the people you record.",
        "We use it only to run LandTracker for you. We do not sell it or show it to other users.",
        "Your files are private. Someone else can see a report only if you share it, and you can cancel it.",
        "The information is stored on servers in Ireland, outside Uganda.",
        "Add only what you need about other people. They have not signed up.",
        "You can download everything or delete your account at any time in Settings.",
    ],
} as const;
