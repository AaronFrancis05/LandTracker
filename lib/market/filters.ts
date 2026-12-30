import type { Tenure } from "@/lib/checks";
import { parseAmount } from "@/lib/format";
import type { SearchFilters } from "@/lib/market/api";

export const TENURES: Tenure[] = ["mailo", "freehold", "leasehold", "customary"];
export const AMOUNTS = ["minPrice", "maxPrice", "minSize", "maxSize"] as const;

/** What is chosen on the page "More choices". It travels between the two pages in the address. */
export type More = Pick<SearchFilters, "tenure" | (typeof AMOUNTS)[number]>;
export type MoreParams = Record<keyof More, string>;

export const NO_MORE: MoreParams = { tenure: "", minPrice: "", maxPrice: "", minSize: "", maxSize: "" };

/** Anything can be in an address, so only what we know is taken from it. */
export const readMore = (params: Partial<MoreParams>): More => ({
    tenure: TENURES.find((tenure) => tenure === params.tenure) ?? null,
    minPrice: parseAmount(params.minPrice ?? ""),
    maxPrice: parseAmount(params.maxPrice ?? ""),
    minSize: parseAmount(params.minSize ?? ""),
    maxSize: parseAmount(params.maxSize ?? ""),
});
