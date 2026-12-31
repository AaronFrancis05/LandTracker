import { router } from "expo-router";
import Head from "expo-router/head";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { LISTING_PHOTO, ListingPhotos, SellerSays, SurveyCard, ThreeFacts } from "@/components/market/ListingParts";
import { shownBySeller, shownWords } from "@/components/market/shown";
import { Loading, LoadingPhoto } from "@/components/Skeleton";
import { Body, Button, EmptyState, ErrorState, Group, Hint, Row, Screen, Section, Small, StatusLine, statusSigns, Title } from "@/components/ui";
import { t } from "@/i18n";
import { formatUgx } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { getListing } from "@/lib/market/api";
import { openToken } from "@/lib/report/link";
import { useApp } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

const ID = /^[0-9a-f-]{36}$/i;

/** One listing for everybody with the link. It shows what every buyer sees: the general area, no papers and no phone number. */
export default function SharedLand() {
    const { user } = useApp();
    const [id] = useState(openToken);
    const { data: listing, failed, retry } = useLoad(useCallback(async () => (ID.test(id) ? getListing(id) : null), [id]));
    const head = (
        <Head>
            <title>{listing ? t("listing.shareTitle", { area: listing.area_name }) : t("app.name")}</title>
            <meta name="robots" content="noindex" />
        </Head>
    );
    if (!listing) {
        return listing === undefined && !failed ? (
            <Screen photo={<LoadingPhoto height={LISTING_PHOTO} />}>
                {head}
                <Loading shape="listing" />
            </Screen>
        ) : (
            <Screen middle>
                {head}
                {failed ? <ErrorState offline onRetry={retry} /> : <EmptyState icon="map" title={t("listing.gone")} />}
            </Screen>
        );
    }
    // With an account the same land opens inside the app, where questions can be asked.
    const open = () => {
        router.replace("/");
        if (user) router.push({ pathname: "/listing/[id]", params: { id: listing.id } });
    };
    return (
        <Screen photo={<ListingPhotos aerial={listing.aerial} paths={listing.photos} />} footer={<Button label={t(user ? "listing.ask" : "listing.openApp")} onPress={open} />}>
            {head}
            <View className="gap-1">
                {listing.status === "under_offer" ? <StatusLine sign="attention">{t("listingStatus.under_offer")}</StatusLine> : null}
                <Title size="3xl" lead={listing.area_name}>
                    {formatUgx(listing.price_ugx)}
                </Title>
            </View>
            <ThreeFacts listing={listing} />
            {listing.survey ? <SurveyCard survey={listing.survey} /> : null}
            {listing.aerial ? <Small>{t("listing.drawn")}</Small> : null}
            {listing.description ? <Body>{listing.description}</Body> : null}
            <SellerSays listing={listing} />
            <Section title={t("listing.before")}>
                <Group>
                    {shownBySeller(listing).map(({ id: check, status }) => (
                        <Row key={check} label={checkName(check)} status={{ sign: statusSigns[status], text: t(shownWords[status].name) }} />
                    ))}
                </Group>
                <Hint>{t("listing.yours")}</Hint>
            </Section>
            <Small>{t("app.notGuarantee")}</Small>
        </Screen>
    );
}
