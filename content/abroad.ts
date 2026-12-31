import { sources } from "./sources.ts";
import type { Reviewable } from "./types.ts";

const draft = { reviewedBy: null, reviewedOn: null } as const;

interface BuyingText {
    citizen: string[];
    other: string[];
    otherNot: string[];
    twoPassports: string;
}
interface SigningText {
    steps: string[];
    never: string[];
}

/** Who may buy what. The same rule as the citizenship check (Land Act, Cap 236, section 41). */
export const buying: Reviewable & { en: BuyingText; lg?: BuyingText } = {
    ...draft,
    sources: [sources.landAct, sources.constitution237, sources.citizenshipRegulations],
    en: {
        citizen: ["Land with a title", "Kibanja or customary land", "A lease"],
        other: ["A lease, up to 99 years"],
        otherNot: ["Mailo or freehold land"],
        twoPassports: "Two passports? Have proof of your Ugandan citizenship ready. If you gave it up, ask an advocate first.",
    },
};

/** Registration of Titles Act, Cap 240: section 130 for the paper and its registration, section 131 for who may witness it outside Uganda. */
export const signing: Reviewable & { en: SigningText; lg?: SigningText } = {
    ...draft,
    sources: [sources.titlesActPdf, sources.titlesAct],
    en: {
        steps: [
            "Your own advocate writes it.",
            "It names this one plot and nothing else.",
            "It has an end date.",
            "You sign it in front of a notary, or of an officer at the Ugandan embassy. Ask your advocate who may be the witness in your country.",
            "Your advocate registers it in Uganda within four months of the day you sign.",
        ],
        never: ["Sell the land later", "Borrow money against it", "Receive your money"],
    },
};
