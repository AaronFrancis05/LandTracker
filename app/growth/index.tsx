import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";

import { bandColors, GrowthBand, GrowthSquare } from "@/components/GrowthBand";
import { AreaMap } from "@/components/map/AreaMap";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Disclosure, EmptyState, ErrorState, Group, Notice, Point, Row, Screen, Segments, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, today } from "@/lib/format";
import { BANDS, endOf, findAreas, getGrowthMap } from "@/lib/growth";
import type { MapArea } from "@/lib/map/html";
import { useLoad } from "@/lib/useLoad";

const PAGE = 30;
const open = (id: string) => router.push({ pathname: "/growth/[id]", params: { id } });

export default function Growth() {
    const { data: map, failed, retry } = useLoad(getGrowthMap);
    const [view, setView] = useState<"map" | "list">("map");
    const [text, setText] = useState("");
    const [shown, setShown] = useState(PAGE);
    /** The area that was pressed on the map. */
    const [chosenId, setChosenId] = useState<string | null>(null);
    const areas = useMemo<MapArea[]>(
        () =>
            (map?.cells ?? []).map(({ id, bounds, area, district, band }) => ({
                id, bounds, label: `${area}, ${district}: ${t(`growth.${band}`)}`, color: bandColors[band], fill: band === "unknown" ? 0 : 0.72, line: band === "unknown" ? 1.5 : 0,
            })),
        [map],
    );
    const found = useMemo(() => findAreas(map?.cells ?? [], text), [map, text]);

    if (!map) {
        return (
            <Screen back title={t("growth.title")}>
                {failed ? <ErrorState offline onRetry={retry} /> : map === null ? <EmptyState icon="trending-up" title={t("growth.none")} /> : <Loading shape="map" />}
            </Screen>
        );
    }
    const end = endOf(map);
    const dates = { from: formatDate(map.data_until), to: formatDate(end) };
    const chosen = map.cells.find((area) => area.id === chosenId);
    return (
        <Screen back title={t("growth.title")} footer={view === "map" && chosen ? <Button kind="secondary" after="arrow-right" label={t("growth.see", { area: chosen.area })} onPress={() => open(chosen.id)} /> : undefined}>
            <Body muted>{t("growth.intro")}</Body>
            {end < today() ? <Notice title={t("growth.oldTitle")}>{t("growth.old", dates)}</Notice> : null}
            <Segments value={view} onChange={setView} options={[{ value: "map", label: t("find.map") }, { value: "list", label: t("find.list") }]} />
            {view === "map" ? (
                <View className="gap-4">
                    <AreaMap areas={areas} label={t("growth.mapLabel")} onOpen={setChosenId} />
                    <View className="flex-row flex-wrap gap-x-5 gap-y-2.5">
                        {BANDS.map((band) => (
                            <GrowthBand key={band} band={band} />
                        ))}
                    </View>
                    <Small>{t("growth.mapHelp")}</Small>
                </View>
            ) : (
                <>
                    <TextField
                        label={t("growth.search")}
                        placeholder={t("example.village")}
                        icon="search"
                        value={text}
                        onChangeText={(next) => {
                            setText(next);
                            setShown(PAGE);
                        }}
                        returnKeyType="search"
                        maxLength={80}
                    />
                    {found.length === 0 ? (
                        <EmptyState icon="map" title={t("growth.noArea")} body={t("growth.noAreaBody")} />
                    ) : (
                        <Group>
                            {found.slice(0, shown).map((area) => (
                                <Row key={area.id} leading={<GrowthSquare band={area.band} />} label={area.area} detail={`${area.district}. ${t(`growth.${area.band}`)}`} onPress={() => open(area.id)} />
                            ))}
                        </Group>
                    )}
                    {found.length > shown ? <Button kind="secondary" label={t("growth.more")} onPress={() => setShown(shown + PAGE)} /> : null}
                </>
            )}
            {end < today() ? null : <Small>{`${t("growth.until", dates)}. ${t("growth.ahead", dates)}`}</Small>}
            <Point icon="trending-up" title={t("growth.residentTitle")}>
                {t("growth.residentBody")}
            </Point>
            <Group>
                <Disclosure title={t("growth.how")}>
                    <Body>{t("growth.howData")}</Body>
                    <Body>{t("growth.howTest")}</Body>
                    <Body>{t("growth.howLimits")}</Body>
                    <Small>{t("growth.credits")}</Small>
                    <Button kind="quiet" icon="external-link" label={t("growth.source")} onPress={() => void Linking.openURL("https://sites.research.google/gr/open-buildings/temporal/")} />
                </Disclosure>
            </Group>
        </Screen>
    );
}
