import type { Source } from "./types.ts";

/** Sources from HANDOVER.md section 10 and the draft legal answers. News and legal commentary are not the law itself. */
export const sources = {
    landAct: {
        title: "Land Act, Cap 236",
        url: "https://ulii.org/akn/ug/act/1998/16/eng@2023-12-31",
    },
    familyLandCase: {
        title: "Law Point Uganda: family land sale set aside under section 40",
        url: "https://www.lawpointuganda.com/post/high-court-voids-2001-family-land-sale-cancels-purchaser-s-title-holds-that-showing-a-purchaser-a",
    },
    circular2026: {
        title: "Ministry of Lands: statement on Administrative Circular No. 02 of 2026",
        url: "https://mediacentre.go.ug/press-room/press-statement-on-the-issuance-of-guidelines-for-the-subdivision-and-consolidation-of-land-in-uganda",
    },
    kibanjaCase: {
        title: "Kato v Kalyesubula [2025] UGHC 800",
        url: "https://ulii.org/en/akn/ug/judgment/ughc/2025/800/eng@2025-07-17",
    },
    ugnlisPoster: {
        title: "Ministry of Lands: how to search on UgNLIS",
        url: "https://mlhud.go.ug/wp-content/uploads/2025/06/UgNlis-Poster-2.pdf",
    },
    ugnlisPortal: { title: "UgNLIS public portal", url: "https://ugnlis.mlhud.go.ug/public" },
    landRegulations: {
        title: "Land Regulations 2004",
        url: "https://mlhud.go.ug/wp-content/uploads/2019/03/The-Land-Regulations-2004.pdf",
    },
    titlesAct: { title: "Registration of Titles Act, Cap 240", url: "https://ulii.org/akn/ug/act/ord/1922/22/eng@2023-12-31" },
    successionAct: { title: "Succession Act, Cap 268", url: "https://ulii.org/akn/ug/act/ord/1906/1" },
    planningAct: { title: "Physical Planning Act, Cap 142", url: "https://ulii.org/akn/ug/act/2010/8/eng@2023-12-31" },
    constitution237: { title: "Constitution, article 237", url: "https://www.uggovagent.ug/constitution/article-237" },
    environmentAct: { title: "National Environment Act, Cap 181", url: "https://ulii.org/akn/ug/act/statute/1995/4/eng@2023-12-31" },
    roadsAct: { title: "Roads Act 2019", url: "https://ulii.org/akn/ug/act/2019/16" },
    surveyAct: { title: "Survey Act", url: "https://ulii.org/en/akn/ug/act/ord/1939/12/eng@2023-12-31" },
    contractsAct: { title: "Contracts Act, Cap 284", url: "https://ulii.org/en/akn/ug/act/2010/7/eng@2023-12-31" },
    advocatesAct: { title: "Advocates Act, Cap 295", url: "https://ulii.org/akn/ug/act/1970/22/eng@2023-12-31" },
    dataAct: { title: "Data Protection and Privacy Act, Cap 97", url: "https://ulii.org/akn/ug/act/2019/9/eng@2023-12-31" },
    dataRegulations: {
        title: "Data Protection and Privacy Regulations 2021",
        url: "https://www.dataguidance.com/sites/default/files/uganda_data_protection_regulations_small.pdf",
    },
    disputesCircular: {
        title: "Uganda Media Centre: Circular No. 1 of 2026 on land disputes",
        url: "https://mediacentre.go.ug/press-room/government-issues-new-guidelines-to-bring-order-to-land-disputes-across-uganda",
    },
    lc1Notice: { title: "allAfrica: LC1 chairpersons and land deals, July 2026", url: "https://allafrica.com/stories/202607170649.html" },
    plotSizeDispute: {
        title: "Lubogo: open letter questioning Circular No. 02 of 2026",
        url: "https://muwado.com/administrative-circular-no-02-of-2026-on-land-subdivision-and-consolidation-legal-weaknesses-practical-challenges-and-recommended-corrections/",
    },
    citizenshipRegulations: {
        title: "Uganda Citizenship Regulations 2009",
        url: "https://www.immigration.go.ug/sites/default/files/2021-06/Uganda-Citizenship-Regulations-%202009.pdf",
    },
    titlesActPdf: { title: "Registration of Titles Act, sections 130 and 131 (Ministry of Lands copy)", url: "https://mlhud.go.ug/wp-content/uploads/2024/09/RTA-CHAPTER-240.pdf" },
} as const satisfies Record<string, Source>;
