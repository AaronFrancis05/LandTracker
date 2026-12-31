import { sources } from "./sources.ts";
import type { Reviewable } from "./types.ts";

/**
 * A draft, shown with a label that says so. Square brackets are facts only the company can supply:
 * fill them in before real people sign up. Change the version whenever the meaning changes.
 * Everyone is then asked again.
 */
export const consent: Reviewable & { version: string; en: ConsentText; lg?: ConsentText } = {
    version: "2026-12-25",
    sources: [sources.dataAct, sources.dataRegulations],
    reviewedBy: null,
    reviewedOn: null,
    en: {
        parts: [
            {
                icon: "building",
                title: "Who runs Ttaka",
                points: [
                    "Ttaka is run by [legal name], [address]. Contact us about your data at [email or phone].",
                ],
            },
            {
                icon: "folder",
                title: "What we store",
                points: [
                    "We store what you add: your account details, details of the land, its location, photos, documents, and the people you record.",
                    "You must give your name and contact details to have an account. Everything else is your choice, but a check may stay incomplete without it.",
                    "Add only what you need about other people, and tell them you have done so. Do not add details of children.",
                ],
            },
            {
                icon: "circle-dot",
                title: "How we use it",
                points: [
                    "We use your information only to run Ttaka for you. We never sell it.",
                ],
            },
            {
                icon: "users",
                title: "Who can see it",
                points: [
                    "If you are buying, your files are private. Someone else can see a report only if you share it, and you can cancel it.",
                    "If you list land for sale, buyers will see parts of what you add. The seller agreement explains which parts.",
                    "Companies that host our service handle your information for us: [names].",
                ],
            },
            {
                icon: "clock",
                title: "How long we keep it",
                points: [
                    "We keep your files until you delete them or close your account. We keep sellers' ID records for longer when the law says we must.",
                ],
            },
            {
                icon: "shield-check",
                title: "Your rights",
                points: [
                    "You can see, correct, download or delete your information in Settings. You can also complain to the Personal Data Protection Office.",
                ],
            },
        ],
        age: "You must be 18 or older to use Ttaka.",
        agree: [
            "I agree to Ttaka using my information as described above.",
            "I agree to my information being stored in Ireland, outside Uganda.",
        ],
    },
};

export interface ConsentText {
    /** What we do with the information, one question at a time. */
    parts: { icon: "building" | "folder" | "circle-dot" | "users" | "clock" | "shield-check"; title: string; points: string[] }[];
    /** Who may use the app. */
    age: string;
    /** Each one has its own box, and none is ticked for the person. */
    agree: string[];
}
