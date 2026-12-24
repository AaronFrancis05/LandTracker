import type { Source } from "./types.ts";

/** Sources from HANDOVER.md section 10. News and legal commentary are not the law itself. */
export const sources = {
    landAct: {
        title: "Land Act, Cap 236",
        url: "https://media.ulii.org/media/legislation/111703/source_file/b7f68ebe63ab0f71/1998-16.pdf",
    },
    familyLandCase: {
        title: "Law Point Uganda: family land sale set aside under section 40",
        url: "https://www.lawpointuganda.com/post/high-court-voids-2001-family-land-sale-cancels-purchaser-s-title-holds-that-showing-a-purchaser-a",
    },
    circular2026: {
        title: "Daily Monitor: Administrative Circular No. 2 of 2026",
        url: "https://www.monitor.co.ug/uganda/news/national/govt-issues-new-guidelines-for-land-titling-use-11245578",
    },
    kibanjaCase: {
        title: "Kato v Kalyesubula [2025] UGHC 800",
        url: "https://www.scribd.com/document/961996595/Ezekiel-Kato-v-Paul-Kalyesubula-2025-UGHC-800-17-July-2025",
    },
    ugnlisPoster: {
        title: "Ministry of Lands: how to search on UgNLIS",
        url: "https://mlhud.go.ug/wp-content/uploads/2025/06/UgNlis-Poster-2.pdf",
    },
    ugnlisPortal: { title: "UgNLIS public portal", url: "https://ugnlis.mlhud.go.ug/public" },
    searchLimits: {
        title: "What a search letter does not show",
        url: "https://globallawexperts.com/how-to-check-land-title-in-uganda-online/",
    },
} as const satisfies Record<string, Source>;
