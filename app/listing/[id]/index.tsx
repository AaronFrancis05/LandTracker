import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect } from "react";
import { View } from "react-native";

import { SaveButton } from "@/components/market/ListingRow";
import { LISTING_PHOTO, ListingPhotos, openWords, SellerSays, ShareListing, SurveyCard, ThreeFacts } from "@/components/market/ListingParts";
import { Loading, LoadingPhoto } from "@/components/Skeleton";
import { Body, Button, EmptyState, ErrorState, Hint, Notice, Screen, Small, StatusLine, Title } from "@/components/ui";
import { t } from "@/i18n";
import { formatUgx } from "@/lib/format";
import { getEnquiry, getListing, startEnquiry } from "@/lib/market/api";
import { noteView } from "@/lib/market/selling";
import type { Listing } from "@/lib/market/types";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

export default function ListingScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: listing, failed, retry } = useLoad(useCallback(() => getListing(id), [id]));
    if (listing === undefined && !failed) {
        return (
            <Screen back photo={<LoadingPhoto height={LISTING_PHOTO} />}>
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

function Details({ listing }: { listing: Listing }) {
    const { busy, error, run } = useAction();
    const { features } = useApp();
    const { id, is_mine: mine } = listing;
    // The seller sees how many people looked, never who.
    useEffect(() => {
        if (!mine) void noteView(id);
    }, [id, mine]);
    const ask = () => void run(async () => router.push({ pathname: "/enquiry/[id]", params: { id: await startEnquiry(listing.id) } }));
    // Your own surveyor works from your own land file of this plot, never from the seller's.
    const ownSurveyor = () =>
        void run(async () => {
            const enquiry = await getEnquiry(await startEnquiry(listing.id));
            router.push({ pathname: "/helpers/[kind]", params: { kind: "surveyor", land: enquiry?.buyer_file_id ?? "" } });
        });
    const card = { ...listing, photo: listing.photos[0] ?? listing.photo };
    return (
        <Screen
            back
            ownTitle
            title={formatUgx(listing.price_ugx)}
            error={error}
            action={
                <View className="flex-row gap-2">
                    <ShareListing listing={listing} />
                    {listing.is_mine ? null : <SaveButton listing={card} />}
                </View>
            }
            footer={listing.is_mine ? undefined : <Button icon="message" label={t("listing.ask")} busy={busy} onPress={ask} />}
            photo={<ListingPhotos aerial={listing.aerial} paths={listing.photos} />}
        >
            <View className="gap-1">
                {listing.status === "under_offer" ? <StatusLine sign="attention">{t("listingStatus.under_offer")}</StatusLine> : null}
                <Title size="3xl" lead={listing.area_name}>
                    {formatUgx(listing.price_ugx)}
                </Title>
            </View>
            {listing.is_mine ? <Hint>{t("listing.mine")}</Hint> : null}
            <ThreeFacts listing={listing} />
            {listing.survey ? <SurveyCard survey={listing.survey} onOwn={features.helpers_enabled && !listing.is_mine ? ownSurveyor : undefined} busy={busy} /> : null}
            <Notice title={t("result.shortNotReady")} onPress={() => router.push({ pathname: "/listing/[id]/shown", params: { id: listing.id } })}>
                {openWords(listing)}
            </Notice>
            {listing.aerial ? <Small>{t("listing.drawn")}</Small> : null}
            {listing.description ? <Body>{listing.description}</Body> : null}
            <SellerSays listing={listing} />
            <Small>{t("app.notGuarantee")}</Small>
        </Screen>
    );
}
