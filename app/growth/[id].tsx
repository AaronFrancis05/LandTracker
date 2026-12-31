import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { bandColors, GrowthBand } from "@/components/GrowthBand";
import { AreaMap } from "@/components/map/AreaMap";
import { Fill } from "@/components/motion";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, EmptyState, ErrorState, Heading, Point, Screen, Section, Small, Title } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, today } from "@/lib/format";
import { endOf, getGrowthMapOnce, startOf } from "@/lib/growth";
import { useLoad } from "@/lib/useLoad";

export default function GrowthAreaScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: map, failed, retry } = useLoad(getGrowthMapOnce);
    const area = map?.cells.find((cell) => cell.id === id);
    if (!map || !area) {
        return (
            <Screen back title={t("growth.title")}>
                {failed ? <ErrorState offline onRetry={retry} /> : map === undefined ? <Loading shape="page" /> : <EmptyState icon="map" title={t("common.notFound")} body={t("common.notFoundBody")} />}
            </Screen>
        );
    }
    const end = endOf(map);
    const dates = { from: formatDate(map.data_until), to: formatDate(end) };
    return (
        <Screen back title={t("growth.title")} footer={<Button label={t("growth.check")} onPress={() => router.push("/file/new")} />}>
            <AreaMap areas={[{ id: area.id, bounds: area.bounds, label: area.area, color: bandColors[area.band], fill: 0.3, line: 2 }]} label={t("growth.areaMap", { area: area.area })} height={200} />
            <View className="gap-2.5">
                <Title size="3xl">{`${area.area}, ${area.district}`}</Title>
                <GrowthBand band={area.band} />
            </View>
            <Body>{t(`growth.${area.band}Says`)}</Body>
            {area.reasons.length > 0 ? (
                <Card>
                    <Heading>{t("growth.covered")}</Heading>
                    <Built date={formatDate(startOf(map))} percent={area.built_before} />
                    <Built date={formatDate(map.data_until)} percent={area.built_now} now />
                    {area.reasons.map((reason) => (
                        <Small key={reason}>{t(`growthReason.${reason}`)}</Small>
                    ))}
                </Card>
            ) : null}
            {area.constraints.map((constraint) => (
                <Point key={constraint} icon="triangle-alert" title={t(`growth.${constraint}Title`)}>
                    {constraint === "steep" ? null : t("growth.checkFirst")}
                </Point>
            ))}
            {area.band === "high" || area.band === "medium" ? (
                <Point icon="trending-up" title={t("growth.residentTitle")}>
                    {t("growth.residentBody")}
                </Point>
            ) : null}
            <Section title={t("growth.sure")}>
                <View className="gap-1.5">
                    {area.confidence ? (
                        <>
                            <Body strong>{t(`growthSure.${area.confidence}`)}</Body>
                            <Body muted>{t(`growthSure.${area.confidence}Why`)}</Body>
                        </>
                    ) : null}
                    <Small>{`${t("growth.until", dates)}. ${t("growth.ahead", dates)}${end < today() ? ` ${t("growth.passed")}` : ""}`}</Small>
                </View>
            </Section>
            <Small>{t("growth.notPlot")}</Small>
        </Screen>
    );
}

/** How much of the land was covered on one day. The bar is the real part of the whole area. */
const Built = ({ date, percent, now = false }: { date: string; percent: number; now?: boolean }) => (
    <View className="gap-2" accessible accessibilityLabel={t("growth.built", { percent, date })}>
        <View className="flex-row justify-between gap-3">
            <Text className="text-md font-normal text-muted-foreground">{date}</Text>
            <Text className="text-md font-bold text-foreground">{`${percent}%`}</Text>
        </View>
        <View className="h-2 overflow-hidden rounded bg-track">
            <Fill from={percent / 100} to={percent / 100} color={now ? "primary" : "growthMedium"} />
        </View>
    </View>
);
