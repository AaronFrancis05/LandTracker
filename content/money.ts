import type { Reviewable } from "./types.ts";

/** What to do when somebody asks for money or already has it. Advice and not law, so it has no sources. */
export const money: Reviewable & { en: MoneyText; lg?: MoneyText } = {
    sources: [],
    reviewedBy: null,
    reviewedOn: null,
    en: {
        never: ["A brother, sister or friend of the seller", "A broker or a worker of a company", "A mobile money number", "A name that is not on the title"],
        already: ["Call your bank or mobile money company now. Ask them to stop it.", "Keep every message and receipt.", "Report it to the police.", "Ask an advocate what to do next."],
    },
};

interface MoneyText {
    never: string[];
    already: string[];
}
