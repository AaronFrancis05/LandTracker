import { sources } from "../sources.ts";
import type { CheckContent } from "../types.ts";

const draft = { version: 2, reviewedBy: null, reviewedOn: null } as const;

/** Checks for land held under custom. */
export const customaryChecks: CheckContent[] = [
    {
        ...draft,
        id: "clan_consent",
        appliesTo: ["customary"],
        critical: true,
        seller: true,
        basis: "law",
        sources: [sources.landAct],
        en: {
            question: "Have the family and clan heads agreed to this sale?",
            why: "Customary land often belongs to a family or clan, not one person. A relative who was left out can challenge the sale.",
            howTo: [
                "Ask who must agree when land is sold in this family or clan. The rules differ from one community to another.",
                "Ask whether any woman, child or person with a disability in the family uses or has a claim to this land. A decision that shuts them out can be cancelled.",
                "Meet them together, with the LC1 if possible.",
                "Write down the names of those who agreed, and add them under People.",
            ],
            whoToSee: "The family head, the clan elders and the LC1 chairperson.",
            ifProblem: "Do not pay until everyone who must agree has agreed in writing.",
        },
    },
    {
        ...draft,
        id: "customary_certificate",
        appliesTo: ["customary"],
        critical: true,
        seller: false,
        basis: "law",
        sources: [sources.landAct],
        en: {
            question: "If there is a Certificate of Customary Ownership (CCO), has the office that issued it confirmed it?",
            why: "Many customary plots have no certificate, and that alone is not a problem. If there is one, it should be real.",
            howTo: [
                "Ask if there is a certificate, and which office issued it.",
                "Take the details to that office and ask them to confirm.",
                "Read the certificate for any limit on selling.",
                "The sale must be registered with the recorder at that office. Until then the land is not yours.",
                "If there is no certificate, choose Not applicable and write that down.",
            ],
            whoToSee: "The office named on the certificate.",
            ifProblem: "Do not pay if the office cannot confirm the certificate, or if it limits the sale. Ask the office and an advocate first.",
        },
    },
];
