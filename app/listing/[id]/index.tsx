import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { LandCard, Pill, purposeIcons } from "@/components/LandCard";
import { AreaMap } from "@/components/map/AreaMap";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Body, Button, Card, EmptyState, ErrorState, Group, Icon, Loading, Notice, Row, Screen, Section, Small, statusLook, type IconName } from "@/components/ui";
import { checkById } from "@/content/checks";
import { t } from "@/i18n";
import { formatDate, formatNumber, formatUgx } from "@/lib/format";
import { checkName, describeLand, numbersText } from "@/lib/landFile";
import { getListing, requestPlotNumbers, startEnquiry, type PlotNumbers } from "@/lib/market/api";
import { toArea } from "@/lib/market/area";
import type { Aerial } from "@/lib/market/outline";
import type { Listing, ListingCheck } from "@/lib/market/types";
import { useApp } from "@/lib/session/AppProvider";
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
    const { user } = useApp();
    const { busy, error, run } = useAction();
    const [numbers, setNumbers] = useState<PlotNumbers | null>(null);
    // The reviewer's look at the ID is already in the facts above.
    const checks = listing.checks.filter((check) => check.check_id !== "seller_identity" || !listing.identity_seen_on);
    const signedIn = (work: () => Promise<unknown>) => (user ? void run(work) : router.push("/sign-in"));
    const ask = () => signedIn(async () => router.push({ pathname: "/enquiry/[id]", params: { id: await startEnquiry(listing.id) } }));

    const area = toArea(listing);
    // Facts only. Never a badge or a score.
    const facts: { icon: IconName; text: string }[] = [];
    if (listing.identity_seen_on) facts.push({ icon: "identification-card", text: t("listing.idSeen", { date: formatDate(listing.identity_seen_on) }) });
    if (listing.platform_search_on) facts.push({ icon: "file-magnifying-glass", text: t("listing.ourSearch", { date: formatDate(listing.platform_search_on) }) });
    if (listing.reviewer_name && listing.reviewed_at) facts.push({ icon: "user", text: t("listing.reviewedBy", { name: listing.reviewer_name, date: formatDate(listing.reviewed_at) }) });
    if (listing.organisation_name) facts.push({ icon: "buildings", text: t("listing.company", { name: listing.organisation_name }) });

    return (
        <Screen
            back
            footer={listing.is_mine ? undefined : <Button icon="chat-circle-text" label={t("listing.ask")} busy={busy} onPress={ask} />}
            photo={listing.aerial || listing.photos.length > 0 ? <Photos aerial={listing.aerial} paths={listing.photos} /> : undefined}
            title={listing.area_name}
            heading={
                <LandCard icon={purposeIcons[listing.purpose]} over={describeLand(listing)} name={listing.area_name}>
                    <View className="gap-3">
                        {listing.status === "under_offer" ? <Pill>{t("listingStatus.under_offer")}</Pill> : null}
                        <Text maxFontSizeMultiplier={1.3} className="text-2xl font-sans-bold text-on-dark">{formatUgx(listing.price_ugx)}</Text>
                        <View className="flex-row flex-wrap justify-between gap-x-6 gap-y-2">
                            <Text className="text-base font-sans text-on-dark">{t("listing.size", { size: formatNumber(listing.size_m2) })}</Text>
                            <Text className="text-base font-sans text-on-dark">{t(`purpose.${listing.purpose}`)}</Text>
                        </View>
                    </View>
                </LandCard>
            }
        >
            {listing.is_mine ? <Notice>{t("listing.mine")}</Notice> : null}
            {error ? <ErrorState message={error} /> : null}
            {listing.aerial ? <Small>{t("listing.aerialNote")}</Small> : null}
            {listing.description ? (
                <Section title={t("listing.about")}>
                    <Card>
                        <Body>{listing.description}</Body>
                    </Card>
                </Section>
            ) : null}
            {area.length > 0 ? (
                <Section title={t("listing.where")}>
                    <View className="overflow-hidden rounded-panel bg-surface">
                        <AreaMap areas={area} label={t("listing.where")} height={200} />
                        <View className="p-5">
                            <Small>{t("listing.whereNote")}</Small>
                        </View>
                    </View>
                </Section>
            ) : null}

            <Section title={t("listing.facts")}>
                <Group>
                    {facts.map((fact) => (
                        <Row key={fact.text} icon={fact.icon} label={fact.text} />
                    ))}
                    {checkNames(t("listing.open"), "todo", checks.filter((check) => check.status === "todo"), t("listing.openHelp"))}
                    {checkNames(t("listing.warning"), "warning", checks.filter((check) => check.status === "warning"))}
                    {checkNames(t("listing.told"), "no_proof", checks.filter((check) => check.status === "ok" && !check.has_proof))}
                    {checkNames(t("listing.done"), "ok", checks.filter((check) => check.status === "ok" && check.has_proof))}
                    {checkNames(t("listing.na"), "not_applicable", checks.filter((check) => check.status === "not_applicable"))}
                </Group>
                <Notice>{t("listing.yours")}</Notice>
                <Small>{t("app.notGuarantee")}</Small>
            </Section>

            <Group>
                {numbers ? (
                    <Row icon="certificate" label={numbersText(numbers) || t("listing.noNumbers")} detail={numbers.county ?? undefined} />
                ) : (
                    <Row icon="certificate" label={t("listing.numbers")} detail={t("listing.numbersHelp")} disabled={busy} onPress={() => signedIn(async () => setNumbers(await requestPlotNumbers(listing.id)))} />
                )}
                {listing.is_mine ? null : (
                    <Row danger icon="flag" label={t("listing.report")} onPress={() => (user ? router.push({ pathname: "/listing/[id]/report", params: { id: listing.id } }) : router.push("/sign-in"))} />
                )}
            </Group>
            {listing.commission_rate !== null ? <Small>{t("listing.commission", { rate: listing.commission_rate * 100 })}</Small> : null}
        </Screen>
    );
}

/** One photo at a time, from edge to edge. The one from above comes first. */
function Photos({ aerial, paths }: { aerial: Aerial | null; paths: string[] }) {
    const { width: screen } = useWindowDimensions();
    const width = Math.min(screen, 640);
    const [shown, setShown] = useState(1);
    const height = aerial ? Math.min(width, 480) : 340;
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

/** A plain function, so that an empty group leaves no line behind. */
function checkNames(title: string, status: keyof typeof statusLook, checks: ListingCheck[], help?: string) {
    const known = checks.filter((check) => checkById.has(check.check_id));
    if (known.length === 0) return null;
    return (
        <View key={status} className="gap-2 p-5">
            <View className="flex-row items-center gap-4">
                <Icon name={statusLook[status].icon} color={statusLook[status].color} />
                <View className="flex-1">
                    <Body strong>{`${title} (${known.length})`}</Body>
                </View>
            </View>
            <View className="gap-2 pl-10">
                {help ? <Small>{help}</Small> : null}
                {known.map((check) => (
                    <Body key={check.check_id}>{checkName(check.check_id)}</Body>
                ))}
            </View>
        </View>
    );
}
