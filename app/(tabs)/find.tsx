import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";

import { AreaMap } from "@/components/map/AreaMap";
import { ListingRow, openListing } from "@/components/market/ListingRow";
import { Body, Button, Choices, Disclosure, EmptyState, ErrorState, Group, Icon, Loading, Screen, Segments, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import type { Tenure } from "@/lib/checks";
import { formatUgx, parseAmount } from "@/lib/format";
import type { MapArea } from "@/lib/map/html";
import { NO_FILTERS, PAGE_SIZE, searchListings, type SearchFilters } from "@/lib/market/api";
import { PURPOSES, type ListingCard, type Purpose } from "@/lib/market/types";
import { useLoad } from "@/lib/useLoad";

const TENURES: Tenure[] = ["mailo", "freehold", "leasehold", "customary"];

/** The seller's place is rounded to 0.01 degrees, so the square covers everywhere it could be. */
const toArea = ({ id, approx_latitude: lat, approx_longitude: lng, price_ugx, area_name }: ListingCard): MapArea[] =>
    lat === null || lng === null
        ? []
        : [{ id, bounds: [lat - 0.005, lng - 0.005, lat + 0.005, lng + 0.005], label: `${area_name}, ${formatUgx(price_ugx)}`, color: "primary" }];

export default function FindLand() {
    const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
    const [area, setArea] = useState("");
    const [view, setView] = useState<"list" | "map">("list");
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
            <View className="flex-row items-end gap-2">
                <View className="flex-1">
                    <TextField label={t("find.area")} value={area} onChangeText={setArea} onSubmitEditing={search} onBlur={search} returnKeyType="search" maxLength={80} />
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={t("find.search")} onPress={search} className="h-14 w-14 items-center justify-center rounded-control bg-primary active:opacity-85">
                    <Icon name="search" color="onPrimary" />
                </Pressable>
            </View>
            <Group>
                <Disclosure title={t("find.filters")}>
                    <Body strong>{t("find.purpose")}</Body>
                    <Choices<Purpose | "any">
                        value={filters.purpose ?? "any"}
                        onChange={(purpose) => change({ purpose: purpose === "any" ? null : purpose })}
                        options={[{ value: "any", label: t("find.any") }, ...PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))]}
                    />
                    <Body strong>{t("file.tenure")}</Body>
                    <Choices<Tenure | "any">
                        value={filters.tenure ?? "any"}
                        onChange={(tenure) => change({ tenure: tenure === "any" ? null : tenure })}
                        options={[{ value: "any", label: t("find.any") }, ...TENURES.map((value) => ({ value, label: t(`tenure.${value}`) }))]}
                    />
                    {(["minPrice", "maxPrice", "minSize", "maxSize"] as const).map((name) => (
                        <TextField key={name} label={t(`find.${name}`)} keyboardType="number-pad" onEndEditing={(event) => change({ [name]: parseAmount(event.nativeEvent.text) })} />
                    ))}
                </Disclosure>
            </Group>
            <Segments value={view} onChange={(next) => setView(next)} options={[{ value: "list", label: t("find.list") }, { value: "map", label: t("find.map") }]} />
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null}
            {!found && !failed ? <Loading /> : null}
            {found?.length === 0 ? <EmptyState title={t("find.emptyTitle")} body={t("find.emptyBody")} /> : null}
            {found?.length ? (
                <>
                    {view === "map" ? (
                        <>
                            <AreaMap areas={found.flatMap(toArea)} label={t("find.map")} onOpen={openListing} />
                            <Small>{t("find.mapNote")}</Small>
                        </>
                    ) : (
                        <>
                            <Small>{t("find.order")}</Small>
                            {found.map((listing) => (
                                <ListingRow key={listing.id} listing={listing} />
                            ))}
                        </>
                    )}
                    {found.length === pages * PAGE_SIZE ? <Button kind="secondary" label={t("find.more")} onPress={() => setPages(pages + 1)} /> : null}
                </>
            ) : null}
        </Screen>
    );
}
