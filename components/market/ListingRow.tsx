import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Icon, Small } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatUgx } from "@/lib/format";
import { describeLand } from "@/lib/landFile";
import type { ListingCard } from "@/lib/market/types";

export const openListing = (id: string) => router.push({ pathname: "/listing/[id]", params: { id } });

export function ListingRow({ listing }: { listing: ListingCard }) {
    return (
        <Pressable accessibilityRole="button" onPress={() => openListing(listing.id)} className="overflow-hidden rounded-panel bg-card active:opacity-85">
            {listing.photo ? <StoredPhoto path={listing.photo} label={t("listing.photo", { number: 1 })} height={168} /> : null}
            <View className="gap-1 p-4">
                <Text className="text-lg font-sans-bold text-foreground">{formatUgx(listing.price_ugx)}</Text>
                <Text className="text-base font-sans-semibold text-foreground">{listing.area_name}</Text>
                <Small>{`${t("listing.size", { size: formatNumber(listing.size_m2) })}. ${describeLand(listing)}.`}</Small>
                {listing.status === "under_offer" ? (
                    <View className="flex-row items-center gap-2 pt-1">
                        <Icon name="hourglass-outline" color="warning" size={18} />
                        <Text className="text-sm font-sans-semibold text-warning">{t("listingStatus.under_offer")}</Text>
                    </View>
                ) : null}
            </View>
        </Pressable>
    );
}
