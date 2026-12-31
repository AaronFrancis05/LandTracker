import { formatUgx, formatUgxShort } from "@/lib/format";
import type { MapArea } from "@/lib/map/html";
import type { ListingCard } from "@/lib/market/types";

/** The seller's place is rounded to 0.01 degrees, so the area covers everywhere it could be. */
export const toArea = ({ id, approx_latitude: lat, approx_longitude: lng, price_ugx, area_name }: ListingCard): MapArea[] =>
    lat === null || lng === null
        ? []
        : [{ id, bounds: [lat - 0.005, lng - 0.005, lat + 0.005, lng + 0.005], label: `${area_name}, ${formatUgx(price_ugx)}`, color: "primary", fill: 0.16, round: true, sign: formatUgxShort(price_ugx).replace("UGX ", "") }];
