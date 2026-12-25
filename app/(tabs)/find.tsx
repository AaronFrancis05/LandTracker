import { useCallback, useState } from "react";
import { View } from "react-native";

import { Photo } from "@/components/Photo";
import { Appear } from "@/components/motion";
import { AreaMap } from "@/components/map/AreaMap";
import { ListingRow, ListingSlider, openListing } from "@/components/market/ListingRow";
import { Body, Button, Card, Chips, Choices, EmptyState, ErrorState, IconButton, Loading, Screen, Segments, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import type { Tenure } from "@/lib/checks";
import { parseAmount } from "@/lib/format";
import { NO_FILTERS, PAGE_SIZE, searchListings, type SearchFilters } from "@/lib/market/api";
import { PURPOSES, type Purpose } from "@/lib/market/types";
import { toArea } from "@/lib/market/area";
import { useLoad } from "@/lib/useLoad";

const TENURES: Tenure[] = ["mailo", "freehold", "leasehold", "customary"];

export default function FindLand() {
    const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
    const [area, setArea] = useState("");
    const [view, setView] = useState<"list" | "map">("list");
    const [open, setOpen] = useState(false);
    const [pages, setPages] = useState(1);
    const read = useCallback(
        async () => (await Promise.all(Array.from({ length: pages }, (_, page) => searchListings(filters, page * PAGE_SIZE)))).flat(),
        [filters, pages],
    );
    const { data: found, failed, reload } = useLoad(read);
    const change = (next: Partial<SearchFilters>) => {
        setPages(1);
        setFilters((current) => ({ ...current, ...next }));
    };
    const search = () => change({ area });

    return (
        <Screen title={t("find.title")}>
            <View className="flex-row items-end gap-3">
                <View className="flex-1">
                    <TextField label={t("find.area")} icon="magnifying-glass" value={area} onChangeText={setArea} onSubmitEditing={search} onBlur={search} returnKeyType="search" maxLength={80} />
                </View>
                <IconButton kind="outline" icon={open ? "x" : "sliders-horizontal"} label={t("find.filters")} expanded={open} onPress={() => setOpen(!open)} />
            </View>
            <Chips<Purpose | "any">
                label={t("find.purpose")}
                value={filters.purpose ?? "any"}
                onChange={(purpose) => change({ purpose: purpose === "any" ? null : purpose })}
                options={[{ value: "any", label: t("find.any") }, ...PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))]}
            />
            {open ? (
                <Card>
                    <Body strong>{t("file.tenure")}</Body>
                    <Choices<Tenure | "any">
                        inCard
                        value={filters.tenure ?? "any"}
                        onChange={(tenure) => change({ tenure: tenure === "any" ? null : tenure })}
                        options={[{ value: "any", label: t("find.any") }, ...TENURES.map((value) => ({ value, label: t(`tenure.${value}`) }))]}
                    />
                    {(["minPrice", "maxPrice", "minSize", "maxSize"] as const).map((name) => (
                        <TextField key={name} label={t(`find.${name}`)} keyboardType="number-pad" defaultValue={filters[name] ? String(filters[name]) : ""} onEndEditing={(event) => change({ [name]: parseAmount(event.nativeEvent.text) })} />
                    ))}
                </Card>
            ) : null}
            <Segments value={view} onChange={(next) => setView(next)} options={[{ value: "list", label: t("find.list") }, { value: "map", label: t("find.map") }]} />
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null}
            {!found && !failed ? <Loading /> : null}
            {found?.length === 0 ? <EmptyState title={t("find.emptyTitle")} body={t("find.emptyBody")}><Photo name="farm" height={180} /></EmptyState> : null}
            {found?.length ? (
                <>
                    {view === "map" ? (
                        <>
                            <AreaMap areas={found.flatMap(toArea)} label={t("find.map")} onOpen={openListing} />
                            <ListingSlider listings={found} />
                            <Small>{t("find.mapNote")}</Small>
                        </>
                    ) : (
                        <>
                            <Small>{t("find.order")}</Small>
                            <View className="gap-4">
                                {found.map((listing, index) => (
                                    <Appear key={listing.id} index={index}>
                                        <ListingRow listing={listing} />
                                    </Appear>
                                ))}
                            </View>
                        </>
                    )}
                    {found.length === pages * PAGE_SIZE ? <Button kind="secondary" label={t("find.more")} onPress={() => setPages(pages + 1)} /> : null}
                </>
            ) : null}
        </Screen>
    );
}
