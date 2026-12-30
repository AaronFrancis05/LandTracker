import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";

import { GrowthBand, GrowthSteps } from "@/components/GrowthBand";
import { AreaMap } from "@/components/map/AreaMap";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, Disclosure, EmptyState, ErrorState, Group, Notice, Row, Screen, Segments, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, today } from "@/lib/format";
import { BANDS, endOf, findAreas, getGrowthMap, type Band } from "@/lib/growth";
import type { MapArea } from "@/lib/map/html";
import { useLoad } from "@/lib/useLoad";

const FILL: Record<Band, number> = { high: 0.75, medium: 0.4, low: 0.12, unknown: 0 };
const PAGE = 30;
const open = (id: string) => router.push({ pathname: "/growth/[id]", params: { id } });

export default function Growth() {
    const { data: map, failed, retry } = useLoad(getGrowthMap);
    const [view, setView] = useState<"map" | "list">("map");
    const [text, setText] = useState("");
    const [shown, setShown] = useState(PAGE);
    const areas = useMemo<MapArea[]>(
        () => (map?.cells ?? []).map(({ id, bounds, area, district, band }) => ({
            id, bounds, label: `${area}, ${district}: ${t(`growth.${band}`)}`, color: band === "unknown" ? "control" : "primary", fill: FILL[band], line: band === "unknown" ? 1.5 : 0,
        })),
        [map],
    );
    const found = useMemo(() => findAreas(map?.cells ?? [], text), [map, text]);

    if (!map) {
        return (
            <Screen back title={t("growth.title")}>
                {failed ? <ErrorState offline onRetry={retry} /> : map === null ? <EmptyState icon="trend-up" title={t("growth.none")} /> : <Loading shape="map" />}
            </Screen>
        );
    }
    const end = endOf(map);
    const dates = { from: formatDate(map.data_until), to: formatDate(end) };
    return (
        <Screen back title={t("growth.title")}>
            <Body>{t("growth.intro")}</Body>
            {end < today() ? <Notice tone="warning">{t("growth.old", dates)}</Notice> : <Body>{`${t("growth.until", dates)}. ${t("growth.ahead", dates)}`}</Body>}
            <Segments value={view} onChange={(next) => setView(next)} options={[{ value: "map", label: t("find.map") }, { value: "list", label: t("find.list") }]} />
            {view === "map" ? (
                <>
                    <AreaMap areas={areas} label={t("growth.mapLabel")} onOpen={open} />
                    <Card>
                        <View className="flex-row flex-wrap gap-x-5 gap-y-3">
                            {BANDS.map((band) => <GrowthBand key={band} band={band} />)}
                        </View>
                        <Small>{t("growth.mapHelp")}</Small>
                    </Card>
                </>
            ) : (
                <>
                    <TextField label={t("growth.search")} placeholder={t("example.village")} icon="magnifying-glass" value={text} onChangeText={(next) => { setText(next); setShown(PAGE); }} returnKeyType="search" maxLength={80} />
                    {found.length === 0 ? <EmptyState icon="map-trifold" title={t("growth.noArea")} body={t("growth.noAreaBody")} /> : (
                        <Group>
                            {found.slice(0, shown).map((area) => (
                                <Row key={area.id} leading={<GrowthSteps band={area.band} />} label={area.area} detail={`${area.district}. ${t(`growth.${area.band}`)}`} onPress={() => open(area.id)} />
                            ))}
                        </Group>
                    )}
                    {found.length > shown ? <Button kind="secondary" label={t("growth.more")} onPress={() => setShown(shown + PAGE)} /> : null}
                </>
            )}
            <Notice icon="house-line">{t("growth.resident")}</Notice>
            <Group>
                <Disclosure title={t("growth.how")}>
                    <Body>{t("growth.howData")}</Body>
                    <Body>{t("growth.howTest")}</Body>
                    <Body>{t("growth.howLimits")}</Body>
                    <Small>{t("growth.credits")}</Small>
                    <Button kind="quiet" icon="arrow-square-out" label={t("growth.source")} onPress={() => void Linking.openURL("https://sites.research.google/gr/open-buildings/temporal/")} />
                </Disclosure>
            </Group>
        </Screen>
    );
}
