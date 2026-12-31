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

const MILLION = 1_000_000;
/** Where the two knobs of the price line can stop. Most land is under 100 million, so there are more stops there. The two ends mean "any price". */
export const PRICE_STOPS = [0, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 500, 1000].map((amount) => amount * MILLION);
export const LAST_STOP = PRICE_STOPS.length - 1;

/** The stop nearest to a price that was typed. */
export function stopOf(price: number | null, end: "low" | "high"): number {
    if (price === null) return end === "low" ? 0 : LAST_STOP;
    const far = PRICE_STOPS.map((stop) => Math.abs(stop - price));
    return far.indexOf(Math.min(...far));
}
/** The price at a stop, as it goes into the address. Nothing at the two ends. */
export const priceAt = (stop: number, end: "low" | "high"): string => (stop === (end === "low" ? 0 : LAST_STOP) ? "" : String(PRICE_STOPS[stop] ?? ""));

export const SIZES = [
    { id: "small", minSize: "", maxSize: "500" },
    { id: "middle", minSize: "500", maxSize: "1000" },
    { id: "large", minSize: "1000", maxSize: "" },
] as const;
export type SizeId = (typeof SIZES)[number]["id"] | "any";
export const sizeOf = ({ minSize, maxSize }: Pick<MoreParams, "minSize" | "maxSize">): SizeId => SIZES.find((size) => size.minSize === minSize && size.maxSize === maxSize)?.id ?? "any";
