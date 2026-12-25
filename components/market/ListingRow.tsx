import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Body, Heading, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatUgx } from "@/lib/format";
import { describeLand } from "@/lib/landFile";
import type { ListingCard } from "@/lib/market/types";

export const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });

export function ListingRow({ listing }: { listing: ListingCard }) {
    return (
        <Pressable accessibilityRole="button" onPress={() => openListing(listing.id)} className="gap-4 pb-6 active:opacity-85">
            {listing.photo ? (
                <View className="overflow-hidden rounded-panel">
                    <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} height={240} />
                </View>
            ) : null}
            <View className="gap-1">
                <Heading>{formatUgx(listing.price_ugx)}</Heading>
                <Body>{listing.area_name}</Body>
                <Body muted>{`${t("listing.size", { size: formatNumber(listing.size_m2) })}. ${describeLand(listing)}.`}</Body>
                {listing.status === "under_offer" ? (
                    <View className="flex-row items-center gap-2 pt-1">
                        <Icon name="handshake" size={20} />
                        <Body strong>{t("listingStatus.under_offer")}</Body>
                    </View>
                ) : null}
            </View>
        </Pressable>
    );
}
