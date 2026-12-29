import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { CheckGroups, StatusMark } from "@/components/CheckMark";
import { Pill } from "@/components/LandCard";
import { AreaMap } from "@/components/map/AreaMap";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { Price } from "@/components/market/Price";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Sheet } from "@/components/Sheet";
import { Body, Button, EmptyState, ErrorState, Group, Heading, Icon, Loading, Notice, Row, Screen, Section, Small, type IconName } from "@/components/ui";
import { checkById } from "@/content/checks";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { formatDate, formatNumber } from "@/lib/format";
import { checkName, describeLand, numbersText } from "@/lib/landFile";
import { getListing, requestPlotNumbers, startEnquiry, type PlotNumbers } from "@/lib/market/api";
import { toArea } from "@/lib/market/area";
import type { Aerial } from "@/lib/market/outline";
import type { Listing, ListingCheck } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

export default function ListingScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: listing, failed, reload } = useLoad(useCallback(() => getListing(id), [id]));
    if (!listing) {
        return (
            <Screen back>
                {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : listing === null ? <EmptyState icon="map-trifold" title={t("listing.gone")} /> : <Loading />}
            </Screen>
        );
    }
    return <Details listing={listing} />;
}

function Details({ listing }: { listing: Listing }) {
    const { busy, error, run } = useAction();
    const [numbers, setNumbers] = useState<PlotNumbers | null>(null);
    /** The check whose sign was pressed. */
    const [asked, setAsked] = useState<string | null>(null);
    // The reviewer's look at the ID is already in the facts above.
    const checks = listing.checks.filter((check) => check.check_id !== "seller_identity" || !listing.identity_seen_on);
    const ask = () => void run(async () => router.push({ pathname: "/enquiry/[id]", params: { id: await startEnquiry(listing.id) } }));

    const area = toArea(listing);
    // Facts only. Never a badge or a score.
    const facts: { icon: IconName; text: string }[] = [];
    if (listing.identity_seen_on) facts.push({ icon: "identification-card", text: t("listing.idSeen", { date: formatDate(listing.identity_seen_on) }) });
    if (listing.platform_search_on) facts.push({ icon: "file-magnifying-glass", text: t("listing.ourSearch", { date: formatDate(listing.platform_search_on) }) });
    if (listing.reviewer_name && listing.reviewed_at) facts.push({ icon: "user", text: t("listing.reviewedBy", { name: listing.reviewer_name, date: formatDate(listing.reviewed_at) }) });
    if (listing.organisation_name) facts.push({ icon: "buildings", text: t("listing.company", { name: listing.organisation_name }) });

    const signs = checks.filter((check) => checkById.has(check.check_id)).map((check) => ({ id: check.check_id, status: shownStatus(check) }));
    const one = signs.find((sign) => sign.id === asked);

    return (
        <Screen
            back
            footer={listing.is_mine ? undefined : <Button icon="chat-circle-text" label={t("listing.ask")} busy={busy} onPress={ask} />}
            photo={listing.aerial || listing.photos.length > 0 ? <Photos aerial={listing.aerial} paths={listing.photos} /> : undefined}
            title={listing.area_name}
            heading={
                <View className="gap-1">
                    {listing.status === "under_offer" ? <Pill>{t("listingStatus.under_offer")}</Pill> : null}
                    <Price large amount={listing.price_ugx} />
                    <Text accessibilityRole="header" aria-level={1} className="text-xl font-sans-semibold text-foreground">
                        {listing.area_name}
                    </Text>
                </View>
            }
        >
            {listing.is_mine ? <Notice>{t("listing.mine")}</Notice> : null}
            {error ? <ErrorState message={error} /> : null}
            <View className="border-b border-border">
                <Spec label={t("listing.sizeLabel")} value={t("listing.size", { size: formatNumber(listing.size_m2) })} />
                <Spec label={t("listing.kind")} value={describeLand(listing)} />
                <Spec label={t("listing.use")} value={t(`purpose.${listing.purpose}`)} />
            </View>
            {listing.aerial ? (
                <View className="flex-row items-center gap-3">
                    <Icon name="pencil-simple" color="mutedForeground" size={20} />
                    <View className="flex-1">
                        <Small>{t("listing.aerialNote")}</Small>
                    </View>
                </View>
            ) : null}
            {listing.description ? <Body>{listing.description}</Body> : null}

            <View className="gap-4 pt-4">
                <Heading>{t("listing.before")}</Heading>
                <CheckGroups checks={signs} says={(status) => shownWords[status]} onOpen={setAsked} />
                <Notice>{t("listing.yours")}</Notice>
            </View>
            {one ? (
                <Sheet title={checkName(one.id)} onClose={() => setAsked(null)}>
                    <View className="flex-row gap-4">
                        <StatusMark large status={one.status} />
                        <View className="flex-1 gap-1">
                            <Body strong>{t(shownWords[one.status].name)}</Body>
                            <Body>{t(shownWords[one.status].body)}</Body>
                        </View>
                    </View>
                </Sheet>
            ) : null}

            {facts.length > 0 ? (
                <Section title={t("listing.facts")}>
                    <Group>
                        {facts.map((fact) => (
                            <Row key={fact.text} icon={fact.icon} label={fact.text} />
                        ))}
                    </Group>
                    <Small>{t("app.notGuarantee")}</Small>
                </Section>
            ) : (
                <Small>{t("app.notGuarantee")}</Small>
            )}

            {area.length > 0 ? (
                <Section title={t("listing.rough")}>
                    <AreaMap areas={area} label={t("listing.where")} height={240} />
                    <Small>{t("listing.whereNote")}</Small>
                </Section>
            ) : null}

            <Group>
                {numbers ? (
                    <Row icon="certificate" label={numbersText(numbers) || t("listing.noNumbers")} detail={numbers.county ?? undefined} />
                ) : (
                    <Row icon="certificate" label={t("listing.numbers")} detail={t("listing.numbersHelp")} disabled={busy} onPress={() => void run(async () => setNumbers(await requestPlotNumbers(listing.id)))} />
                )}
                {listing.is_mine ? null : (
                    <Row danger icon="flag" label={t("listing.report")} onPress={() => router.push({ pathname: "/listing/[id]/report", params: { id: listing.id } })} />
                )}
            </Group>
            {listing.commission_rate !== null ? <Small>{t("listing.commission", { rate: listing.commission_rate * 100 })}</Small> : null}
        </Screen>
    );
}

/** What the seller showed is never the buyer's own check, so the signs have other words here. */
const shownWords: Record<DisplayStatus, { name: TextKey; body: TextKey }> = {
    todo: { name: "listing.open", body: "listing.todoSays" },
    ok: { name: "listing.done", body: "listing.okSays" },
    no_proof: { name: "listing.told", body: "listing.toldSays" },
    warning: { name: "listing.warning", body: "listing.warningSays" },
    problem: { name: "status.problem", body: "mark.problem" },
    not_applicable: { name: "listing.na", body: "listing.naSays" },
};
const shownStatus = ({ status, has_proof }: ListingCheck): DisplayStatus => (status === "ok" && !has_proof ? "no_proof" : status);

/** One fact about the land on a line of its own. */
const Spec = ({ label, value }: { label: string; value: string }) => (
    <View className="flex-row flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-border py-4">
        <Text className="text-base font-sans text-muted-foreground">{label}</Text>
        <Text className="shrink text-base font-sans-semibold text-foreground">{value}</Text>
    </View>
);

/** One photo at a time, from edge to edge. The one from above comes first. */
function Photos({ aerial, paths }: { aerial: Aerial | null; paths: string[] }) {
    const { width: screen } = useWindowDimensions();
    const width = Math.min(screen, 640);
    const [shown, setShown] = useState(1);
    const height = aerial ? Math.min(width * 1.05, 520) : 380;
    const total = paths.length + (aerial ? 1 : 0);
    return (
        <View>
            <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={({ nativeEvent }) => setShown(Math.round(nativeEvent.contentOffset.x / width) + 1)}
                scrollEventThrottle={32}
            >
                {aerial ? <AerialPhoto aerial={aerial} width={width} height={height} /> : null}
                {paths.map((path, index) => (
                    <StoredPhoto key={path} path={path} label={t("listing.photo", { number: index + 1 })} width={width} height={height} />
                ))}
            </ScrollView>
            {total > 1 ? (
                <View className="absolute bottom-10 right-4 rounded-full bg-foreground px-4 py-1">
                    <Text className="text-sm font-sans-semibold text-on-primary">{t("result.progress", { done: shown, total })}</Text>
                </View>
            ) : null}
        </View>
    );
}
