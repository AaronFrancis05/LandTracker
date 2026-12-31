import { useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";

import { AerialPhoto } from "@/components/market/AerialPhoto";
import { ListingPhoto } from "@/components/market/ListingPhoto";
import { shownBySeller } from "@/components/market/shown";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { SurveyPlan } from "@/components/market/SurveyPlan";
import { Sheet } from "@/components/Sheet";
import { Body, Button, Card, Icon, IconButton, LargeText, Small, type IconName } from "@/components/ui";
import { PAGE_WIDTH, shadows } from "@/constants/theme";
import { t } from "@/i18n";
import { formatDate, formatNumber } from "@/lib/format";
import type { Aerial } from "@/lib/market/outline";
import type { Listing, Purpose, SurveyFacts } from "@/lib/market/types";
import { webLink } from "@/lib/report/link";
import { shareWords } from "@/lib/share";

export const LISTING_PHOTO = 330;
const uses: Record<Purpose, IconName> = { home: "house", farm: "trees", business: "building", industry: "building" };

/** How many checks need care, and how many nobody has shown yet. */
export function openWords(listing: Listing): string {
    const shown = shownBySeller(listing);
    const warnings = shown.filter(({ status }) => status === "warning" || status === "problem").length;
    const open = shown.filter(({ status }) => status === "todo").length;
    const parts = [
        warnings > 0 && t(warnings === 1 ? "result.warningOne" : "result.warnings", { count: warnings }),
        open > 0 && t(open === 1 ? "listing.checkOpen" : "listing.checksOpen", { count: open }),
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : t("listing.ownChecks");
}

/** Sends a link that opens this land in Ttaka. It shows what every buyer sees, and only the general area. */
export function ShareListing({ listing }: { listing: Pick<Listing, "id" | "area_name"> }) {
    const link = webLink("land", listing.id);
    if (!link) return null;
    return <IconButton icon="share" label={t("listing.share")} onPress={() => void shareWords(t("listing.shareMessage", { area: listing.area_name, link })).catch(() => undefined)} />;
}

/** The size says whether somebody measured it. */
export const ThreeFacts = ({ listing }: { listing: Listing }) => (
    <View className="flex-row flex-wrap gap-2">
        <FactCard icon="ruler" value={t("listing.size", { size: formatNumber(listing.size_m2) })} label={t(listing.survey ? "listing.measured" : listing.measured === "plan" ? "listing.planSaid" : listing.measured === "not_yet" ? "listing.notMeasured" : "listing.sizeLabel")} />
        <FactCard icon="file-text" value={listing.interest === "title" ? t("listing.titled") : t(`interest.${listing.interest}`)} label={listing.tenure === "customary" || listing.tenure === "unsure" ? t("listing.kind") : t(`tenure.${listing.tenure}`)} />
        <FactCard icon={uses[listing.purpose]} value={t(`purpose.${listing.purpose}`)} label={t("listing.use")} />
    </View>
);

/** Who measured it, and who paid. A survey shows the size and the edges, never who owns the land. */
export function SurveyCard({ survey, onOwn, busy = false }: { survey: SurveyFacts; onOwn?(): void; busy?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <Card>
            <View className="flex-row gap-4">
                <Icon name="ruler" />
                <View className="flex-1 gap-0.5">
                    <Body strong>{t("listing.measuredBy")}</Body>
                    <Small>{t("listing.measuredWho", { name: survey.surveyor_name, date: formatDate(survey.measured_on) })}</Small>
                </View>
            </View>
            <Button small kind="secondary" label={t("listing.seePlan")} onPress={() => setOpen(true)} />
            {onOwn ? <Button small kind="plain" label={t("listing.ownSurveyor")} busy={busy} onPress={onOwn} /> : null}
            {open ? (
                <Sheet title={t("survey.plan")} onClose={() => setOpen(false)}>
                    <SurveyPlan survey={survey} />
                </Sheet>
            ) : null}
        </Card>
    );
}

/** What the seller answered about who lives there, and which company stands in for them. */
export function SellerSays({ listing }: { listing: Listing }) {
    const says = [listing.lives_there && t(`listing.lives.${listing.lives_there}`), listing.helper_name && t("listing.standsIn", { name: listing.helper_name })].filter(Boolean);
    return says.length > 0 ? <Body>{says.join(" ")}</Body> : null;
}

/** One of the three facts that people look for first. */
export const FactCard = ({ icon, value, label }: { icon: IconName; value: string; label: string }) => (
    <View className="min-w-[96px] flex-1 items-center gap-1 rounded-photo border border-border bg-paper px-1.5 py-3.5" style={shadows.card}>
        <Icon name={icon} color="primary" />
        <LargeText size="md" most={1.4} className="pt-0.5 text-center font-semibold text-foreground">
            {value}
        </LargeText>
        <Text className="text-center text-xs font-normal text-muted-foreground">{label}</Text>
    </View>
);

/** One photo at a time, from edge to edge. The one from above comes first. */
export function ListingPhotos({ aerial, paths }: { aerial: Aerial | null; paths: string[] }) {
    const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
    const [shown, setShown] = useState(1);
    const total = paths.length + (aerial ? 1 : 0);
    if (total === 0) return <ListingPhoto of={{ photo: null, aerial: null }} width={width} height={LISTING_PHOTO} />;
    return (
        <View>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={({ nativeEvent }) => setShown(Math.round(nativeEvent.contentOffset.x / width) + 1)} scrollEventThrottle={32}>
                {aerial ? <AerialPhoto aerial={aerial} width={width} height={LISTING_PHOTO} /> : null}
                {paths.map((path, index) => (
                    <StoredPhoto key={path} path={path} label={t("listing.photo", { number: index + 1 })} width={width} height={LISTING_PHOTO} />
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
