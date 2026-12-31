import { router } from "expo-router";
import { Text, useWindowDimensions, View } from "react-native";

import { ListingPhoto } from "@/components/market/ListingPhoto";
import { Press } from "@/components/motion";
import { IconButton, LargeText, OnPhoto, Small, StatusLine } from "@/components/ui";
import { PAGE_WIDTH, shadows, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { formatNumber, formatUgxShort } from "@/lib/format";
import { isSaved, toggleSaved } from "@/lib/market/saved";
import type { ListingCard } from "@/lib/market/types";
import { useApp, useStore } from "@/lib/session/AppProvider";

export const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });

export const placeAndSize = (listing: Pick<ListingCard, "area_name" | "size_m2">) => `${listing.area_name} · ${t("listing.size", { size: formatNumber(listing.size_m2) })}`;

/** The width of a page without its two sides. */
export const usePageWidth = () => Math.min(useWindowDimensions().width, PAGE_WIDTH) - 2 * spacing[5.5];

/** A heart that fills when the land is kept for later. */
export function SaveButton({ listing }: { listing: ListingCard }) {
    const { store } = useApp();
    const saved = isSaved(useStore(), listing.id);
    return <IconButton icon="heart" selected={saved} label={t(saved ? "saved.remove" : "saved.add")} onPress={() => void toggleSaved(store, listing)} />;
}

/** One listing in a list: a large photo, and under it the price, the place and the size. */
export function ListingRow({ listing, gone = false }: { listing: ListingCard; /** It is not listed any more. */ gone?: boolean }) {
    const width = usePageWidth();
    return (
        <View>
            <Press accessibilityRole="button" disabled={gone} onPress={() => openListing(listing.id)} className="gap-2.5 active:opacity-85">
                <View className="overflow-hidden rounded-[16px]" style={gone ? { opacity: 0.55 } : undefined}>
                    <ListingPhoto of={listing} width={width} height={listing.aerial ? 240 : 196} />
                </View>
                <View className="gap-0.5">
                    <View className="flex-row flex-wrap items-center justify-between gap-x-3">
                        <LargeText size="xl" most={1.4} className="font-bold text-foreground">
                            {formatUgxShort(listing.price_ugx)}
                        </LargeText>
                        {gone ? <StatusLine sign="attention">{t("saved.gone")}</StatusLine> : listing.status === "under_offer" ? <StatusLine sign="attention">{t("listingStatus.under_offer")}</StatusLine> : <Small>{t(`interest.${listing.interest}`)}</Small>}
                    </View>
                    <Text className="text-base font-normal text-muted-foreground">{placeAndSize(listing)}</Text>
                    {listing.aerial ? <Small>{t("listing.drawn")}</Small> : null}
                </View>
            </Press>
            <OnPhoto value>
                <View className="absolute right-3 top-3">
                    <SaveButton listing={listing} />
                </View>
            </OnPhoto>
        </View>
    );
}

/** The chosen listing over the map. */
export const ListingOnMap = ({ listing }: { listing: ListingCard }) => (
    <Press accessibilityRole="button" onPress={() => openListing(listing.id)} className="flex-row items-center gap-3.5 rounded-chip bg-paper p-3 active:opacity-85" style={shadows.float}>
        <View className="overflow-hidden rounded-xl">
            <ListingPhoto of={listing} width={104} height={92} />
        </View>
        <View className="flex-1 gap-0.5">
            <LargeText size="xl" most={1.3} className="font-bold text-foreground">
                {formatUgxShort(listing.price_ugx)}
            </LargeText>
            <Text numberOfLines={2} className="text-md font-normal text-muted-foreground">
                {placeAndSize(listing)}
            </Text>
            {listing.status === "under_offer" ? <StatusLine sign="attention">{t("listingStatus.under_offer")}</StatusLine> : <Small>{t(`interest.${listing.interest}`)}</Small>}
        </View>
    </Press>
);
