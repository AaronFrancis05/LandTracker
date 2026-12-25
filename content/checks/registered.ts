import { sources } from "../sources.ts";
import type { CheckContent } from "../types.ts";

const draft = { version: 1, reviewedBy: null, reviewedOn: null } as const;

/** Checks for land with a title, including leases, and for a kibanja on titled land. */
export const registeredChecks: CheckContent[] = [
    {
        ...draft,
        id: "registry_search",
        appliesTo: ["title", "lease", "kibanja"],
        critical: true,
        seller: true,
        basis: "law",
        sources: [sources.ugnlisPoster, sources.ugnlisPortal],
        en: {
            question: "Do you have an official search letter for this land?",
            why: "The search letter shows what the land registry has on record. A photocopy of a title from the seller does not.",
            howTo: [
                "Open the search guide in Learn and follow the steps.",
                "Get the search letter yourself. Do not accept one from the seller.",
                "Add the letter here, with the date on it.",
            ],
            whoToSee: "The UgNLIS portal, or the Ministry Zonal Office for the area.",
            ifProblem: "Do not pay. If the registry has no record of the title, ask the Ministry Zonal Office why.",
        },
    },
    {
        ...draft,
        id: "title_match",
        appliesTo: ["title", "lease"],
        critical: true,
        seller: true,
        basis: "practice",
        sources: [sources.ugnlisPoster],
        en: {
            question: "Do the name, plot details and size match the search letter?",
            why: "A forged or old title often differs from the registry in one small detail.",
            howTo: [
                "Put the title and the search letter side by side.",
                "Compare the owner's name, the block and plot (or volume and folio) and the size.",
                "Every detail should be the same.",
            ],
            whoToSee: "An advocate, or the Ministry Zonal Office for the area.",
            ifProblem: "Do not pay. Ask the Ministry Zonal Office to explain the difference.",
        },
    },
    {
        ...draft,
        id: "encumbrances",
        appliesTo: ["title", "lease"],
        critical: true,
        seller: true,
        basis: "practice",
        sources: [sources.ugnlisPortal],
        en: {
            question: "Is the search letter free of mortgages, caveats and court orders?",
            why: "These mean that a bank, another person or a court has a claim on the land.",
            howTo: [
                "Read the part of the letter that lists encumbrances.",
                "If there is one, ask the seller for proof that it has been removed.",
                "Then get a new search letter to confirm it.",
            ],
            whoToSee: "An advocate, and the bank or person named in the letter.",
            ifProblem: "Do not pay until a new search letter shows that the claim is gone.",
        },
    },
    {
        ...draft,
        id: "boundary_survey",
        appliesTo: ["title", "lease"],
        critical: true,
        seller: false,
        basis: "practice",
        sources: [],
        en: {
            question: "Has a registered surveyor opened the boundaries?",
            why: "The land you were shown may not be the land on the title. Only a survey can show this. A phone location cannot.",
            howTo: [
                "Choose your own registered surveyor.",
                "Be there when the boundaries are opened, with the neighbours.",
                "Add the surveyor's report here.",
            ],
            whoToSee: "A registered surveyor you have chosen.",
            ifProblem: "Do not pay until the difference on the ground has been explained and settled.",
        },
    },
    {
        ...draft,
        id: "lease_terms",
        appliesTo: ["lease"],
        critical: true,
        seller: true,
        basis: "practice",
        sources: [],
        en: {
            question: "Do you know how many years are left, the ground rent, and whose consent is needed?",
            why: "A lease ends. Unpaid rent or a missing consent can cause you to lose it.",
            howTo: [
                "Read the lease and work out how many years are left.",
                "Ask for ground rent receipts.",
                "Look for any rule that the land owner must agree to a sale.",
            ],
            whoToSee: "An advocate, and the owner who gave the lease.",
            ifProblem: "Do not pay until an advocate has explained the risk in the lease.",
        },
    },
    {
        ...draft,
        id: "landlord_consent",
        appliesTo: ["kibanja"],
        critical: true,
        seller: true,
        basis: "law",
        sources: [sources.landAct, sources.kibanjaCase],
        en: {
            question: "Was the registered owner offered the kibanja first, and did they agree to this sale in writing?",
            why: "The Land Act (Cap 236, sections 35 and 36) covers this. Without the registered owner's written consent, the right to stay on the land can be lost.",
            howTo: [
                "Use the search letter to find out who the registered owner is.",
                "Meet the owner. Ask if they were offered the kibanja first.",
                "Get their consent in writing and add a photo of it.",
            ],
            whoToSee: "The registered owner of the land, and an advocate.",
            ifProblem: "Do not pay. Ask the seller to get the registered owner's written consent first.",
        },
    },
    {
        ...draft,
        id: "ground_rent",
        appliesTo: ["kibanja"],
        critical: true,
        seller: true,
        basis: "practice",
        sources: [],
        en: {
            question: "Have you seen receipts for busuulu (ground rent)?",
            why: "Receipts show that the registered owner accepts the seller as a tenant. Unpaid rent can become your problem.",
            howTo: ["Ask for the latest receipts and add photos.", "Ask the registered owner if any rent is unpaid."],
            whoToSee: "The registered owner or their agent.",
            ifProblem: "Do not pay until the unpaid rent is settled and you have a receipt.",
        },
    },
];
