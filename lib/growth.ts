import { unwrap } from "@/lib/remote";
import { supabase } from "@/lib/supabase";

/** "unknown" is always shown as "Not enough data". It never means low growth. */
export const BANDS = ["high", "medium", "low", "unknown"] as const;
export type Band = (typeof BANDS)[number];

export interface GrowthArea {
    id: string;
    /** The town or village nearest the middle. */
    area: string;
    district: string;
    /** South, west, north, east. */
    bounds: [number, number, number, number];
    band: Band;
    confidence: "low" | "medium" | "high" | null;
    reasons: GrowthReason[];
    constraints: ("wetland" | "forest" | "protected" | "steep")[];
    /** Percent of the land covered by buildings, two years before the newest map and on it. */
    built_before: number;
    built_now: number;
}
export type GrowthReason = "growing_here" | "growing_slowly" | "little_growth";

export interface GrowthMap {
    version: string;
    /** The day of the newest building map used. */
    data_until: string;
    horizon_years: number;
    published_at: string;
    cells: GrowthArea[];
}

let latest: GrowthMap | null = null;

/** Null when the map is switched off or nothing is published. The database decides that. */
export async function getGrowthMap(): Promise<GrowthMap | null> {
    latest = unwrap(await supabase.rpc("growth_map")) as GrowthMap | null;
    return latest;
}
/** Opening an area from the map does not download the map again. */
export const getGrowthMapOnce = async () => latest ?? getGrowthMap();

const addYears = (day: string, years: number) => `${Number(day.slice(0, 4)) + years}${day.slice(4)}`;

/** The last day the map speaks about. */
export const endOf = ({ data_until, horizon_years }: Pick<GrowthMap, "data_until" | "horizon_years">) => addYears(data_until, horizon_years);

/** The older of the two building maps that are compared. */
export const startOf = ({ data_until }: Pick<GrowthMap, "data_until">) => addYears(data_until, -2);

export function findAreas(cells: readonly GrowthArea[], text: string): GrowthArea[] {
    const wanted = text.trim().toLowerCase();
    return cells.filter(({ area, district }) => `${area}, ${district}`.toLowerCase().includes(wanted));
}
