import { clsx } from "clsx";
import { useCallback, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { purposeIcons } from "@/components/LandCard";
import { Photo } from "@/components/Photo";
import { Sheet, Explain } from "@/components/Sheet";
import { Appear, Press } from "@/components/motion";
import { AreaMap } from "@/components/map/AreaMap";
import { ListingRow, ListingSlider, openListing } from "@/components/market/ListingRow";
import { Body, Button, Chips, Choices, EmptyState, ErrorState, Icon, IconButton, Loading, overTabs, Screen, TextField } from "@/components/ui";
import { colors, lift, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import type { Tenure } from "@/lib/checks";
import { parseAmount } from "@/lib/format";
import { NO_FILTERS, PAGE_SIZE, searchListings, type SearchFilters } from "@/lib/market/api";
import { PURPOSES, type Purpose } from "@/lib/market/types";
import { toArea } from "@/lib/market/area";
import { useLoad } from "@/lib/useLoad";

const TENURES: Tenure[] = ["mailo", "freehold", "leasehold", "customary"];

export default function FindLand() {
    const { top, bottom } = useSafeAreaInsets();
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
    const search = () => {
        if (area !== filters.area) change({ area });
    };
    const chosen = [filters.tenure, filters.minPrice, filters.maxPrice, filters.minSize, filters.maxSize].filter(Boolean).length;

    const bar = (
        <View className="gap-3">
            <View className={clsx("min-h-16 flex-row items-center gap-2 rounded-full pl-5 pr-2", view === "map" ? "bg-paper" : "bg-surface")} style={view === "map" ? lift : undefined}>
                <Icon name="magnifying-glass" color="mutedForeground" />
                <TextInput
                    accessibilityLabel={t("find.area")}
                    placeholder={t("find.area")}
                    placeholderTextColor={colors.mutedForeground}
                    value={area}
                    onChangeText={setArea}
                    onSubmitEditing={search}
                    onBlur={search}
                    returnKeyType="search"
                    maxLength={80}
                    className="min-w-0 flex-1 self-stretch py-3 text-base font-sans text-foreground outline-none"
                />
                <View>
                    <IconButton kind={view === "map" ? "plain" : "onPhoto"} icon="sliders-horizontal" label={t("find.filters")} expanded={open} onPress={() => setOpen(true)} />
                    {chosen > 0 ? <View className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-primary" /> : null}
                </View>
            </View>
            <Chips<Purpose | "any">
                label={t("find.purpose")}
                onMap={view === "map"}
                value={filters.purpose ?? "any"}
                onChange={(purpose) => change({ purpose: purpose === "any" ? null : purpose })}
                options={[{ value: "any", label: t("find.any") }, ...PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`), icon: purposeIcons[value] }))]}
            />
        </View>
    );
    const more = open ? (
        <Sheet title={t("find.filters")} done={t("find.show")} onClose={() => setOpen(false)}>
            <Body strong>{t("file.tenure")}</Body>
            <Choices<Tenure | "any">
                value={filters.tenure ?? "any"}
                onChange={(tenure) => change({ tenure: tenure === "any" ? null : tenure })}
                options={[{ value: "any", label: t("find.any") }, ...TENURES.map((value) => ({ value, label: t(`tenure.${value}`) }))]}
            />
            {(["minPrice", "maxPrice", "minSize", "maxSize"] as const).map((name) => (
                <TextField key={name} label={t(`find.${name}`)} keyboardType="number-pad" defaultValue={filters[name] ? String(filters[name]) : ""} onChangeText={(text) => change({ [name]: parseAmount(text) })} />
            ))}
        </Sheet>
    ) : null;
    const turn = (
        <Press accessibilityRole="button" onPress={() => setView(view === "map" ? "list" : "map")} className="min-h-14 flex-row items-center gap-3 rounded-full bg-foreground px-6 active:opacity-85" style={lift}>
            <Icon name={view === "map" ? "list-checks" : "map-trifold"} color="onPrimary" />
            <Text className="text-base font-sans-semibold text-on-primary">{t(view === "map" ? "find.list" : "find.map")}</Text>
        </Press>
    );
    const none = found?.length === 0 ? <EmptyState title={t("find.emptyTitle")} body={t("find.emptyBody")}>{view === "map" ? null : <Photo name="farm" height={200} />}</EmptyState> : null;
    const wrong = failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null;

    if (view === "map") {
        return (
            <View className="flex-1 bg-background">
                {found ? <AreaMap areas={found.flatMap(toArea)} label={t("find.map")} over={{ top: top + 148, bottom: overTabs(bottom) + 228 }} onOpen={openListing} /> : null}
                <View pointerEvents="box-none" className="absolute inset-x-0 top-0 w-full max-w-[640px] gap-3 self-center px-4" style={{ paddingTop: top + spacing[3] }}>
                    {bar}
                    {!found && !failed ? <Loading /> : null}
                </View>
                <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 gap-2" style={{ paddingBottom: overTabs(bottom) + spacing[2] }}>
                    <View pointerEvents="box-none" className="flex-row items-center justify-between px-4">
                        <Explain icon="info" title={t("find.general")} body={t("find.mapNote")}>
                            <View className="min-h-14 flex-row items-center gap-2 rounded-full bg-paper px-5" style={lift}>
                                <Icon name="info" size={20} />
                                <Text className="text-sm font-sans-semibold text-foreground">{t("find.general")}</Text>
                            </View>
                        </Explain>
                        {turn}
                    </View>
                    {found?.length ? <ListingSlider listings={found} /> : <View className="px-4">{wrong ?? none}</View>}
                </View>
                {more}
            </View>
        );
    }
    return (
        <View className="flex-1">
            <Screen tab title={t("find.title")} action={<Explain icon="info" title={t("find.orderTitle")} body={t("find.order")} />}>
                {bar}
                {wrong}
                {!found && !failed ? <Loading /> : null}
                {none}
                {found?.length ? (
                    <View className="gap-9 pb-14">
                        {found.map((listing, index) => (
                            <Appear key={listing.id} index={index}>
                                <ListingRow listing={listing} />
                            </Appear>
                        ))}
                        {found.length === pages * PAGE_SIZE ? <Button kind="secondary" label={t("find.more")} onPress={() => setPages(pages + 1)} /> : null}
                    </View>
                ) : null}
            </Screen>
            {found?.length ? (
                <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 items-center" style={{ paddingBottom: overTabs(bottom) + spacing[3] }}>
                    {turn}
                </View>
            ) : null}
            {more}
        </View>
    );
}
