import { sources } from "./sources.ts";
import type { Reviewable } from "./types.ts";

/**
 * A draft. What a user can send to somebody they recorded in a file, because the law says that
 * person must be told. Square brackets are facts only the company can supply. It stays hidden
 * until an advocate has reviewed it, because it is sent to people outside the app.
 */
export const peopleNotice: Reviewable & { en: string; lg?: string } = {
    sources: [sources.dataAct],
    reviewedBy: null,
    reviewedOn: null,
    en: "Hello. I am checking a piece of land before a sale, and I have recorded your name, how you are connected to the land and, if you gave it, your phone number. I keep this in Ttaka, an app run by [legal name], [address]. It is stored in Ireland, outside Uganda, until I delete it or close my account. Someone else can see it only if I share a report. You can ask me to show, correct or delete what I wrote about you. You can also contact Ttaka at [email or phone], or complain to the Personal Data Protection Office.",
};
