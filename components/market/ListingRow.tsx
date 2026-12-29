import { router } from "expo-router";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { Pill } from "@/components/LandCard";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { Price } from "@/components/market/Price";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Press } from "@/components/motion";
import { Body, Icon, Small, type IconName } from "@/components/ui";
import { lift } from "@/constants/theme";
import { t } from "@/i18n";
import { formatNumber, formatUgxShort } from "@/lib/format";
import { describeLand } from "@/lib/landFile";
import type { ListingCard } from "@/lib/market/types";

export const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });

const Part = ({ icon, children }: { icon: IconName; children: string }) => (
    <View className="shrink flex-row items-center gap-2">
        <Icon name={icon} color="mutedForeground" size={20} />
        <Text className="shrink text-sm font-sans text-muted-foreground">{children}</Text>
    </View>
);

const Facts = ({ listing }: { listing: ListingCard }) => (
    <View className="flex-row flex-wrap gap-x-5 gap-y-2">
        <Part icon="ruler">{t("listing.size", { size: formatNumber(listing.size_m2) })}</Part>
        <Part icon="certificate">{describeLand(listing)}</Part>
        {/* The outline on a photo is the seller's own drawing, so that is always said beside it. */}
        {listing.aerial ? <Part icon="pencil-simple">{t("listing.drawn")}</Part> : null}
    </View>
);

/** One listing in the list: a large photo, and straight on the page under it the price and the place. */
export function ListingRow({ listing }: { listing: ListingCard }) {
    const width = Math.min(useWindowDimensions().width, 640) - 32;
    // With a photo from above, the place and the price are written on the land itself.
    if (listing.aerial) {
        return (
            <Press accessibilityRole="button" onPress={() => openListing(listing.id)} className="gap-4 active:opacity-85">
                <View className="overflow-hidden rounded-panel bg-surface">
                    <AerialPhoto
                        aerial={listing.aerial}
                        width={width}
                        height={Math.min(width * 1.2, 520)}
                        words={{ place: listing.area_name, price: listing.price_ugx, underOffer: listing.status === "under_offer" }}
                    />
                </View>
                <Facts listing={listing} />
            </Press>
        );
    }
    return (
        <Press accessibilityRole="button" onPress={() => openListing(listing.id)} className="gap-4 active:opacity-85">
            {listing.photo ? (
                <View className="overflow-hidden rounded-panel">
                    <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} height={260} />
                </View>
            ) : null}
            {listing.status === "under_offer" ? (
                <View className={listing.photo ? "absolute left-4 top-4" : ""}>
                    <Pill>{t("listingStatus.under_offer")}</Pill>
                </View>
            ) : null}
            <View className="gap-2">
                <Price amount={listing.price_ugx} />
                <Body strong>{listing.area_name}</Body>
                <Facts listing={listing} />
            </View>
        </Press>
    );
}

/** The same listings over the map, side by side. */
export const ListingSlider = ({ listings }: { listings: ListingCard[] }) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0" contentContainerClassName="gap-3 px-4 py-2">
        {listings.map((listing) => (
            <Press
                key={listing.id}
                accessibilityRole="button"
                onPress={() => openListing(listing.id)}
                className="flex-row items-center gap-4 rounded-panel bg-paper p-3 active:opacity-85"
                style={[{ width: 300 }, lift]}
            >
                <View className="overflow-hidden rounded-control">
                    {listing.aerial ? (
                        <AerialPhoto small aerial={listing.aerial} width={96} height={96} />
                    ) : listing.photo ? (
                        <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} width={96} height={96} />
                    ) : null}
                </View>
                <View className="flex-1 gap-1">
                    <Text className="text-lg font-display text-foreground">{formatUgxShort(listing.price_ugx)}</Text>
                    <Text numberOfLines={2} className="text-sm font-sans text-muted-foreground">
                        {listing.area_name}
                    </Text>
                    <Small>{t("listing.size", { size: formatNumber(listing.size_m2) })}</Small>
                </View>
            </Press>
        ))}
    </ScrollView>
);
