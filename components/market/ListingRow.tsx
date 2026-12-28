import { router } from "expo-router";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { Pill } from "@/components/LandCard";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Press } from "@/components/motion";
import { Body, Icon, Small, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatUgx } from "@/lib/format";
import { describeLand } from "@/lib/landFile";
import type { ListingCard } from "@/lib/market/types";

export const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });

const Part = ({ icon, children }: { icon: IconName; children: string }) => (
    <View className="shrink flex-row items-center gap-2">
        <Icon name={icon} color="primary" size={20} />
        <Text className="shrink text-sm font-sans text-muted-foreground">{children}</Text>
    </View>
);

const Facts = ({ listing }: { listing: ListingCard }) => (
    <>
        <Part icon="ruler">{t("listing.size", { size: formatNumber(listing.size_m2) })}</Part>
        <Part icon="certificate">{describeLand(listing)}</Part>
    </>
);

/** One listing in the list: the seller's photo, the price and the place. */
export function ListingRow({ listing }: { listing: ListingCard }) {
    const width = Math.min(useWindowDimensions().width, 640) - 32;
    // With a photo from above, the place and the price are written on the land itself.
    if (listing.aerial) {
        return (
            <Press accessibilityRole="button" onPress={() => openListing(listing.id)} className="overflow-hidden rounded-panel bg-surface active:opacity-85">
                <AerialPhoto
                    aerial={listing.aerial}
                    width={width}
                    height={Math.min(width * 1.2, 520)}
                    words={{ place: listing.area_name, price: listing.price_ugx, underOffer: listing.status === "under_offer" }}
                />
                <View className="gap-3 border-t border-border p-5">
                    <View className="flex-row flex-wrap gap-x-5 gap-y-2">
                        <Facts listing={listing} />
                    </View>
                    <Small>{t("listing.aerialNote")}</Small>
                </View>
            </Press>
        );
    }
    return (
        <Press accessibilityRole="button" onPress={() => openListing(listing.id)} className="overflow-hidden rounded-panel bg-surface active:opacity-85">
            {listing.photo ? <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} height={220} /> : null}
            {listing.status === "under_offer" ? (
                <View className={listing.photo ? "absolute left-4 top-4" : "px-5 pt-5"}>
                    <Pill>{t("listingStatus.under_offer")}</Pill>
                </View>
            ) : null}
            <View className="gap-3 p-5">
                <View className="gap-1">
                    <Text className="text-xl font-sans-bold text-foreground">{formatUgx(listing.price_ugx)}</Text>
                    <Body>{listing.area_name}</Body>
                </View>
                <View className="flex-row flex-wrap gap-x-5 gap-y-2 border-t border-border pt-3">
                    <Facts listing={listing} />
                </View>
            </View>
        </Press>
    );
}

/** The same listings under the map, side by side. */
export const ListingSlider = ({ listings }: { listings: ListingCard[] }) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-3 px-4">
        {listings.map((listing) => (
            <Press
                key={listing.id}
                accessibilityRole="button"
                onPress={() => openListing(listing.id)}
                className="flex-row overflow-hidden rounded-panel bg-surface active:opacity-85"
                style={{ width: 312 }}
            >
                {listing.aerial ? (
                    <AerialPhoto small aerial={listing.aerial} width={112} height={128} />
                ) : listing.photo ? (
                    <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} width={112} height={128} />
                ) : null}
                <View className="flex-1 justify-center gap-1 p-4">
                    <Body strong>{formatUgx(listing.price_ugx)}</Body>
                    <Small>{listing.area_name}</Small>
                    <Small>{t("listing.size", { size: formatNumber(listing.size_m2) })}</Small>
                </View>
            </Press>
        ))}
    </ScrollView>
);
