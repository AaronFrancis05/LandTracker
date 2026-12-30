import { router, useLocalSearchParams } from "expo-router";

import { GrowthBand } from "@/components/GrowthBand";
import { AreaMap } from "@/components/map/AreaMap";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, EmptyState, ErrorState, Group, Notice, Row, Screen, Section, Small } from "@/components/ui";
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
            <Screen back>
                {failed ? <ErrorState offline onRetry={retry} /> : map === undefined ? <Loading shape="page" /> : <EmptyState icon="file-text" title={t("common.notFound")} body={t("common.notFoundBody")} />}
            </Screen>
        );
    }
    const end = endOf(map);
    const dates = { from: formatDate(map.data_until), to: formatDate(end) };
    return (
        <Screen back title={`${area.area}, ${area.district}`} footer={<Button label={t("growth.check")} onPress={() => router.push("/file/new")} />}>
            <Card>
                <GrowthBand band={area.band} />
                <Body>{t(`growth.${area.band}Says`)}</Body>
            </Card>
            {area.band === "high" || area.band === "medium" ? <Notice icon="house-line">{t("growth.resident")}</Notice> : null}
            {area.constraints.map((constraint) => <Notice key={constraint} tone="warning">{t(`growth.${constraint}`)}</Notice>)}
            {area.reasons.length > 0 ? (
                <Section title={t("growth.why")}>
                    <Group>
                        {area.reasons.map((reason) => <Row key={reason} label={t(`growthReason.${reason}`)} />)}
                        <Row label={t("growth.built", { percent: area.built_before, date: formatDate(startOf(map)) })} />
                        <Row label={t("growth.built", { percent: area.built_now, date: formatDate(map.data_until) })} />
                    </Group>
                </Section>
            ) : null}
            <Section title={t("growth.sure")}>
                <Group>
                    {area.confidence ? <Row label={t(`growthSure.${area.confidence}`)} detail={t(`growthSure.${area.confidence}Why`)} /> : null}
                    <Row label={t("growth.until", dates)} detail={end < today() ? t("growth.ahead", dates) + " " + t("growth.passed") : t("growth.ahead", dates)} />
                </Group>
            </Section>
            <AreaMap areas={[{ id: area.id, bounds: area.bounds, label: area.area, color: "primary", fill: 0.15 }]} label={t("growth.areaMap", { area: area.area })} height={240} />
            <Small>{t("growth.notPlot")}</Small>
        </Screen>
    );
}
