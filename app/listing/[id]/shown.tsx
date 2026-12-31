import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { AreaMap } from "@/components/map/AreaMap";
import { shownBySeller, shownWords } from "@/components/market/shown";
import { Sheet } from "@/components/Sheet";
import { Loading } from "@/components/Skeleton";
import { Body, Button, EmptyState, ErrorState, Group, Hint, Row, Screen, Section, Small, StatusLine, statusSigns } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import { checkName, numbersText } from "@/lib/landFile";
import { getListing, requestPlotNumbers, startEnquiry, type PlotNumbers } from "@/lib/market/api";
import { toArea } from "@/lib/market/area";
import type { Listing } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** What the seller has shown, and what is known about the listing. */
export default function ShownScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: listing, failed, retry } = useLoad(useCallback(() => getListing(id), [id]));
    if (listing) return <Shown listing={listing} />;
    return (
        <Screen back title={t("listing.before")}>
            {failed ? <ErrorState offline onRetry={retry} /> : listing === null ? <EmptyState icon="map" title={t("listing.gone")} /> : <Loading shape="iconRows" />}
        </Screen>
    );
}

function Shown({ listing }: { listing: Listing }) {
    const { busy, error, run } = useAction();
    const [numbers, setNumbers] = useState<PlotNumbers | null>(null);
    /** The check that was pressed. */
    const [asked, setAsked] = useState<string | null>(null);
    const ask = () => void run(async () => router.push({ pathname: "/enquiry/[id]", params: { id: await startEnquiry(listing.id) } }));
    const shown = shownBySeller(listing);
    // What is open or not proved is always in view. Only what was shown with proof waits behind a tap.
    const [all, setAll] = useState(false);
    const open = shown.filter(({ status }) => status !== "ok" && status !== "not_applicable");
    const listed = all || open.length === 0 ? shown : open;
    const one = shown.find((check) => check.id === asked);
    const area = toArea(listing).map((place) => ({ ...place, sign: undefined }));
    // Facts only. Never a badge or a score.
    const facts: string[] = [];
    if (listing.identity_seen_on) facts.push(t("listing.idSeen", { date: formatDate(listing.identity_seen_on) }));
    if (listing.platform_search_on) facts.push(t("listing.ourSearch", { date: formatDate(listing.platform_search_on) }));
    if (listing.reviewer_name && listing.reviewed_at) facts.push(t("listing.reviewedBy", { name: listing.reviewer_name, date: formatDate(listing.reviewed_at) }));
    if (listing.organisation_name) facts.push(t("listing.company", { name: listing.organisation_name }));
    return (
        <Screen back title={listing.area_name} error={error} footer={listing.is_mine ? undefined : <Button icon="message" label={t("listing.ask")} busy={busy} onPress={ask} />}>
            <Section title={t("listing.before")} more={listed.length < shown.length ? { label: t("result.allCount", { count: shown.length }), onPress: () => setAll(true) } : undefined}>
                <Group>
                    {listed.map(({ id, status }) => (
                        <Row key={id} label={checkName(id)} status={{ sign: statusSigns[status], text: t(shownWords[status].name) }} onPress={() => setAsked(id)} />
                    ))}
                </Group>
                <Hint>{t("listing.yours")}</Hint>
            </Section>
            {facts.length > 0 ? (
                <Section title={t("listing.facts")}>
                    <View className="gap-2.5">
                        {facts.map((fact) => (
                            <Body key={fact}>{fact}</Body>
                        ))}
                    </View>
                    <Small>{t("app.notGuarantee")}</Small>
                </Section>
            ) : null}
            {listing.description ? (
                <Section title={t("listing.about")}>
                    <Body>{listing.description}</Body>
                </Section>
            ) : null}
            {area.length > 0 ? (
                <Section title={t("listing.rough")}>
                    <AreaMap areas={area} label={t("listing.where")} height={180} />
                    <Small>{t("listing.whereNote")}</Small>
                </Section>
            ) : null}
            <Group>
                {numbers ? (
                    <Row icon="hash" label={numbersText(numbers) || t("listing.noNumbers")} detail={numbers.county ?? undefined} />
                ) : (
                    <Row acts icon="hash" label={t("listing.numbers")} detail={t("listing.numbersHelp")} disabled={busy} onPress={() => void run(async () => setNumbers(await requestPlotNumbers(listing.id)))} />
                )}
            </Group>
            {listing.commission_rate !== null ? <Small>{t("listing.commission", { rate: listing.commission_rate * 100 })}</Small> : null}
            {listing.is_mine ? null : <Button kind="quiet" icon="flag" label={t("listing.report")} onPress={() => router.push({ pathname: "/listing/[id]/report", params: { id: listing.id } })} />}
            {one ? (
                <Sheet title={checkName(one.id)} onClose={() => setAsked(null)}>
                    <StatusLine sign={statusSigns[one.status]}>{t(shownWords[one.status].name)}</StatusLine>
                    <Body>{t(shownWords[one.status].body)}</Body>
                </Sheet>
            ) : null}
        </Screen>
    );
}
