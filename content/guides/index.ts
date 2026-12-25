import { sources } from "../sources.ts";
import type { GuideContent } from "../types.ts";

const draft = { reviewedBy: null, reviewedOn: null } as const;

export const guides: GuideContent[] = [
    {
        ...draft,
        id: "land-types",
        sources: [sources.landAct],
        en: {
            title: "What is the seller selling?",
            summary: "The five things people sell, and how to tell which one it is.",
            sections: [
                {
                    heading: "Title on mailo or freehold land",
                    paragraphs: [
                        "The seller is the registered owner and holds a title. The land has no end date.",
                        "Mailo land is common in central Uganda. Other people may have rights to live on it, so always check who is there.",
                    ],
                },
                {
                    heading: "Kibanja",
                    paragraphs: [
                        "The seller lives on or uses land that someone else holds the title to. You are buying the right to occupy, not the title.",
                        "The registered owner matters as much as the seller. You need the owner's written consent.",
                    ],
                },
                {
                    heading: "Lease",
                    paragraphs: ["The seller holds the land for a fixed number of years. Ask how many are left, and what rent is due."],
                },
                {
                    heading: "Customary land",
                    paragraphs: [
                        "The land is held under the customs of a family or clan. There is often no title. Some people have a Certificate of Customary Ownership (CCO).",
                        "The people who must agree may be more than the person selling.",
                    ],
                },
                {
                    heading: "If you are not sure",
                    steps: [
                        "Ask the seller: do you have a title? Whose name is on it?",
                        "If the name is not the seller's, it may be a kibanja, or the seller may be acting for someone else.",
                        "If there is no title at all, ask the LC1 how the land is held.",
                        "If you still do not know, ask an advocate before you go further.",
                    ],
                },
            ],
        },
    },
    {
        ...draft,
        id: "search-letter",
        sources: [sources.ugnlisPoster, sources.ugnlisPortal, sources.searchLimits],
        link: { label: "Open the official UgNLIS portal", url: "https://ugnlis.mlhud.go.ug/public" },
        en: {
            title: "How to get an official search letter",
            summary: "Search the land registry through UgNLIS, the government's land portal.",
            sections: [
                {
                    heading: "What you need",
                    steps: [
                        "The title details: volume and folio, or county, block and plot. Ask the seller for them.",
                        "A phone or computer, and a way to pay.",
                        "The Ministry of Lands says each search costs UGX 10,000. Check the price on the portal before you pay.",
                    ],
                },
                {
                    heading: "Steps",
                    steps: [
                        "Open the official portal, or the UgNLIS app from the Ministry of Lands.",
                        "Create your own account, or sign in. LandTracker never needs your UgNLIS password.",
                        "Pay the search fee as the portal explains.",
                        "Choose Search letter and enter the title details.",
                        "Save the letter on your phone.",
                        "Come back to your land file and add the letter, with the date on it.",
                    ],
                },
                {
                    heading: "The county can be confusing",
                    paragraphs: [
                        "UgNLIS uses the old land registry counties, not today's local government counties. If a search finds nothing, check the county name on the title.",
                    ],
                },
                {
                    heading: "The letter, not the screen",
                    paragraphs: [
                        "The portal says its search results do not replace the official search letter. Get the letter itself.",
                        "The portal copies its records once a day, and there can be delays.",
                    ],
                },
                {
                    heading: "What the letter does not show",
                    paragraphs: [
                        "It does not show who lives on the land, or whether a spouse agreed to the sale. Do the other checks too.",
                    ],
                },
            ],
        },
    },
    {
        ...draft,
        id: "visit-safely",
        sources: [sources.ugnlisPortal],
        en: {
            title: "How to visit land safely",
            summary: "What to do before, during and after a visit.",
            sections: [
                {
                    heading: "Before you go",
                    steps: ["Go in daylight.", "Take someone with you, and tell a third person where you are going.", "Carry no cash."],
                },
                {
                    heading: "On the land",
                    steps: [
                        "Walk the whole boundary, not only the road side.",
                        "Take photos in the app. It works without internet.",
                        "Save the location while you are standing there.",
                        "Speak to the neighbours without the seller, if you can.",
                    ],
                },
                {
                    heading: "Afterwards",
                    steps: ["Fill in the checks the same day.", "Do not let anyone rush you into paying a deposit."],
                },
            ],
        },
    },
];

export const guideById = new Map(guides.map((guide) => [guide.id, guide]));
