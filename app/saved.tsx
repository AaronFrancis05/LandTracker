import { useCallback, useState } from "react";
import { View } from "react-native";

import { ListingRow } from "@/components/market/ListingRow";
import { EmptyState, ErrorState, Screen, Segments } from "@/components/ui";
import { t } from "@/i18n";
import { getListing } from "@/lib/market/api";
import { savedLand } from "@/lib/market/saved";
import { useStore } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

/** Each listing as it is now, or null when it is gone. */
async function stillListed(ids: string) {
    const listings = await Promise.all(ids.split(",").filter(Boolean).map(async (id) => [id, await getListing(id)] as const));
    return new Map(listings);
}

/** Land that somebody marked with a heart, from this phone. Online it is only asked what is still listed. */
export default function Saved() {
    const saved = savedLand(useStore());
    // Asked for once. Taking a heart away does not need the internet.
    const [ids] = useState(() => saved.map((land) => land.id).join());
    const read = useCallback(() => stillListed(ids), [ids]);
    const { data: now, failed, retry } = useLoad(read);
    const [part, setPart] = useState<"here" | "gone">("here");
    // Until the answer comes, and without internet, everything counts as still listed.
    const isGone = (id: string) => {
        const listing = now?.get(id);
        return listing === null || (listing !== undefined && listing.status !== "live" && listing.status !== "under_offer");
    };
    const gone = saved.filter((land) => isGone(land.id));
    const here = saved.filter((land) => !isGone(land.id));
    const shown = part === "gone" ? gone : here;
    return (
        <Screen back title={t("saved.title")}>
            {saved.length === 0 ? <EmptyState icon="heart" title={t("saved.emptyTitle")} body={t("saved.emptyBody")} /> : null}
            {gone.length > 0 ? (
                <Segments
                    value={part}
                    onChange={setPart}
                    options={[
                        { value: "here", label: t("saved.here", { count: here.length }) },
                        { value: "gone", label: t("saved.goneCount", { count: gone.length }) },
                    ]}
                />
            ) : null}
            {failed && saved.length > 0 ? <ErrorState offline old onRetry={retry} /> : null}
            <View className="gap-6">
                {shown.map((land) => {
                    const listing = now?.get(land.id);
                    return <ListingRow key={land.id} listing={listing ? { ...land, price_ugx: listing.price_ugx, size_m2: listing.size_m2, area_name: listing.area_name, status: listing.status } : land} gone={part === "gone"} />;
                })}
            </View>
        </Screen>
    );
}
