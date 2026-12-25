import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";

import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Body, Button, EmptyState, ErrorState, Group, Heading, Icon, Loading, Notice, Row, Screen, Section, Small, statusLook } from "@/components/ui";
import { checkById } from "@/content/checks";
import { t } from "@/i18n";
import { formatDate, formatNumber, formatUgx } from "@/lib/format";
import { checkName, describeLand, numbersText } from "@/lib/landFile";
import { getListing, requestPlotNumbers, startEnquiry, type PlotNumbers } from "@/lib/market/api";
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
                {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : listing === null ? <EmptyState title={t("listing.gone")} /> : <Loading />}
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

    // Facts only. Never a badge or a score.
    const facts = [
        listing.identity_seen_on && t("listing.idSeen", { date: formatDate(listing.identity_seen_on) }),
        listing.platform_search_on && t("listing.ourSearch", { date: formatDate(listing.platform_search_on) }),
        listing.reviewer_name && listing.reviewed_at && t("listing.reviewedBy", { name: listing.reviewer_name, date: formatDate(listing.reviewed_at) }),
        listing.organisation_name && t("listing.company", { name: listing.organisation_name }),
    ].filter((fact): fact is string => Boolean(fact));

    return (
        <Screen
            back
            footer={listing.is_mine ? undefined : <Button icon="chatbubble-ellipses-outline" label={t("listing.ask")} busy={busy} onPress={ask} />}
            top={
                listing.photos.length > 0 ? (
                    <ScrollView horizontal className="-mx-5 mb-5" contentContainerClassName="gap-2 px-5" showsHorizontalScrollIndicator={false}>
                        {listing.photos.map((path, index) => (
                            <View key={path} className="overflow-hidden rounded-panel">
                                <StoredPhoto path={path} label={t("listing.photo", { number: index + 1 })} width={listing.photos.length > 1 ? 300 : 350} height={220} />
                            </View>
                        ))}
                    </ScrollView>
                ) : undefined
            }
            title={formatUgx(listing.price_ugx)}
        >
            {listing.is_mine ? <Notice>{t("listing.mine")}</Notice> : null}
            <View className="gap-1">
                <Body strong>{listing.area_name}</Body>
                <Body muted>{`${t("listing.size", { size: formatNumber(listing.size_m2) })}. ${describeLand(listing)}. ${t(`purpose.${listing.purpose}`)}.`}</Body>
                {listing.status === "under_offer" ? <Body strong>{t("listingStatus.under_offer")}</Body> : null}
            </View>
            {error ? <ErrorState message={error} /> : null}
            {listing.description ? (
                <Section title={t("listing.about")}>
                    <Body>{listing.description}</Body>
                </Section>
            ) : null}

            <Section title={t("listing.facts")}>
                <Group>
                    {facts.map((fact) => (
                        <Row key={fact} icon="document-text-outline" label={fact} />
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
                    <Row icon="reader-outline" label={numbersText(numbers) || t("listing.noNumbers")} detail={numbers.county ?? undefined} />
                ) : (
                    <Row icon="reader-outline" label={t("listing.numbers")} detail={t("listing.numbersHelp")} disabled={busy} onPress={() => signedIn(async () => setNumbers(await requestPlotNumbers(listing.id)))} />
                )}
                {listing.is_mine ? null : (
                    <Row danger icon="flag-outline" label={t("listing.report")} onPress={() => (user ? router.push({ pathname: "/listing/[id]/report", params: { id: listing.id } }) : router.push("/sign-in"))} />
                )}
            </Group>
            {listing.commission_rate !== null ? <Small>{t("listing.commission", { rate: listing.commission_rate * 100 })}</Small> : null}
        </Screen>
    );
}

/** A plain function, so that an empty group leaves no line behind. */
function checkNames(title: string, status: keyof typeof statusLook, checks: ListingCheck[], help?: string) {
    const known = checks.filter((check) => checkById.has(check.check_id));
    if (known.length === 0) return null;
    return (
        <View key={status} className="gap-2 px-4 py-4">
            <View className="flex-row items-center gap-2">
                <Icon name={statusLook[status].icon} color={statusLook[status].color} />
                <Heading>{`${title} (${known.length})`}</Heading>
            </View>
            {help ? <Small>{help}</Small> : null}
            {known.map((check) => (
                <Body key={check.check_id}>{checkName(check.check_id)}</Body>
            ))}
        </View>
    );
}
