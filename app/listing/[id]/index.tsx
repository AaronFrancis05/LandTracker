import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { AerialPhoto } from "@/components/market/AerialPhoto";
import { SaveButton } from "@/components/market/ListingRow";
import { ListingPhoto } from "@/components/market/ListingPhoto";
import { shownBySeller } from "@/components/market/shown";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Loading, LoadingPhoto } from "@/components/Skeleton";
import { Body, Button, EmptyState, ErrorState, Hint, Icon, LargeText, Notice, Screen, Small, StatusLine, Title, type IconName } from "@/components/ui";
import { PAGE_WIDTH, shadows } from "@/constants/theme";
import { t } from "@/i18n";
import { formatNumber, formatUgx } from "@/lib/format";
import { getListing, startEnquiry } from "@/lib/market/api";
import type { Aerial } from "@/lib/market/outline";
import type { Listing, Purpose } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const PHOTO_HEIGHT = 330;
const uses: Record<Purpose, IconName> = { home: "house", farm: "trees", business: "building", industry: "building" };

export default function ListingScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: listing, failed, retry } = useLoad(useCallback(() => getListing(id), [id]));
    if (listing === undefined && !failed) {
        return (
            <Screen back photo={<LoadingPhoto height={PHOTO_HEIGHT} />}>
                <Loading shape="listing" />
            </Screen>
        );
    }
    if (!listing) {
        return (
            <Screen back middle>
                {failed ? <ErrorState offline onRetry={retry} /> : <EmptyState icon="map" title={t("listing.gone")} />}
            </Screen>
        );
    }
    return <Details listing={listing} />;
}

/** How many checks need care, and how many nobody has shown yet. */
function openWords(listing: Listing): string {
    const shown = shownBySeller(listing);
    const warnings = shown.filter(({ status }) => status === "warning" || status === "problem").length;
    const open = shown.filter(({ status }) => status === "todo").length;
    const parts = [
        warnings > 0 && t(warnings === 1 ? "result.warningOne" : "result.warnings", { count: warnings }),
        open > 0 && t(open === 1 ? "listing.checkOpen" : "listing.checksOpen", { count: open }),
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : t("listing.ownChecks");
}

function Details({ listing }: { listing: Listing }) {
    const { busy, error, run } = useAction();
    const ask = () => void run(async () => router.push({ pathname: "/enquiry/[id]", params: { id: await startEnquiry(listing.id) } }));
    const card = { ...listing, photo: listing.photos[0] ?? listing.photo };
    return (
        <Screen
            back
            ownTitle
            title={formatUgx(listing.price_ugx)}
            error={error}
            action={listing.is_mine ? undefined : <SaveButton listing={card} />}
            footer={listing.is_mine ? undefined : <Button icon="message" label={t("listing.ask")} busy={busy} onPress={ask} />}
            photo={<Photos aerial={listing.aerial} paths={listing.photos} />}
        >
            <View className="gap-1">
                {listing.status === "under_offer" ? <StatusLine sign="attention">{t("listingStatus.under_offer")}</StatusLine> : null}
                <Title size="3xl" lead={listing.area_name}>
                    {formatUgx(listing.price_ugx)}
                </Title>
            </View>
            {listing.is_mine ? <Hint>{t("listing.mine")}</Hint> : null}
            <View className="flex-row flex-wrap gap-2">
                <FactCard icon="ruler" value={t("listing.size", { size: formatNumber(listing.size_m2) })} label={t("listing.sizeLabel")} />
                <FactCard icon="file-text" value={listing.interest === "title" ? t("listing.titled") : t(`interest.${listing.interest}`)} label={listing.tenure === "customary" || listing.tenure === "unsure" ? t("listing.kind") : t(`tenure.${listing.tenure}`)} />
                <FactCard icon={uses[listing.purpose]} value={t(`purpose.${listing.purpose}`)} label={t("listing.use")} />
            </View>
            <Notice title={t("result.shortNotReady")} onPress={() => router.push({ pathname: "/listing/[id]/shown", params: { id: listing.id } })}>
                {openWords(listing)}
            </Notice>
            {listing.aerial ? <Small>{t("listing.drawn")}</Small> : null}
            {listing.description ? <Body>{listing.description}</Body> : null}
            <Small>{t("app.notGuarantee")}</Small>
        </Screen>
    );
}

/** One of the three facts that people look for first. */
const FactCard = ({ icon, value, label }: { icon: IconName; value: string; label: string }) => (
    <View className="min-w-[96px] flex-1 items-center gap-1 rounded-photo border border-border bg-paper px-1.5 py-3.5" style={shadows.card}>
        <Icon name={icon} color="primary" />
        <LargeText size="md" most={1.4} className="pt-0.5 text-center font-semibold text-foreground">
            {value}
        </LargeText>
        <Text className="text-center text-xs font-normal text-muted-foreground">{label}</Text>
    </View>
);

/** One photo at a time, from edge to edge. The one from above comes first. */
function Photos({ aerial, paths }: { aerial: Aerial | null; paths: string[] }) {
    const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
    const [shown, setShown] = useState(1);
    const total = paths.length + (aerial ? 1 : 0);
    if (total === 0) return <ListingPhoto of={{ photo: null, aerial: null }} width={width} height={PHOTO_HEIGHT} />;
    return (
        <View>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={({ nativeEvent }) => setShown(Math.round(nativeEvent.contentOffset.x / width) + 1)} scrollEventThrottle={32}>
                {aerial ? <AerialPhoto aerial={aerial} width={width} height={PHOTO_HEIGHT} /> : null}
                {paths.map((path, index) => (
                    <StoredPhoto key={path} path={path} label={t("listing.photo", { number: index + 1 })} width={width} height={PHOTO_HEIGHT} />
                ))}
            </ScrollView>
            {total > 1 ? (
                <View className="absolute bottom-9 right-4 overflow-hidden rounded-[10px] px-3 py-1">
                    <View className="absolute inset-0 bg-shade opacity-80" />
                    <Text className="text-sm font-semibold text-on-dark">{t("result.progress", { done: shown, total })}</Text>
                </View>
            ) : null}
        </View>
    );
}
