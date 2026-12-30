import { clsx } from "clsx";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Photo } from "@/components/Photo";
import { Explain } from "@/components/Sheet";
import { Press } from "@/components/motion";
import { AreaMap } from "@/components/map/AreaMap";
import { ListingRow, ListingSlider, openListing } from "@/components/market/ListingRow";
import { Loading } from "@/components/Skeleton";
import { Button, Chips, EmptyState, ErrorState, Icon, IconButton, PhoneBack, Screen, overTabs } from "@/components/ui";
import { colors, lift, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { NO_FILTERS, PAGE_SIZE, searchListings, type SearchFilters } from "@/lib/market/api";
import { AMOUNTS, NO_MORE, readMore, type MoreParams } from "@/lib/market/filters";
import { PURPOSES, type Purpose } from "@/lib/market/types";
import { toArea } from "@/lib/market/area";
import { useLoad } from "@/lib/useLoad";

export default function FindLand() {
    const { top, bottom } = useSafeAreaInsets();
    const [here, setHere] = useState<Pick<SearchFilters, "area" | "purpose">>(NO_FILTERS);
    const { tenure = "", minPrice = "", maxPrice = "", minSize = "", maxSize = "" } = useLocalSearchParams<Partial<MoreParams>>();
    const filters = useMemo<SearchFilters>(() => ({ area: here.area, purpose: here.purpose, ...readMore({ tenure, minPrice, maxPrice, minSize, maxSize }) }), [here, tenure, minPrice, maxPrice, minSize, maxSize]);
    const [area, setArea] = useState("");
    const [view, setView] = useState<"list" | "map">("list");
    const [pages, setPages] = useState(1);
    const read = useCallback(
        async () => (await Promise.all(Array.from({ length: pages }, (_, page) => searchListings(filters, page * PAGE_SIZE)))).flat(),
        [filters, pages],
    );
    const { data: found, failed, reload, retry } = useLoad(read);
    const change = (next: Partial<typeof here>) => {
        setPages(1);
        setHere((current) => ({ ...current, ...next }));
    };
    const search = () => {
        if (area !== filters.area) change({ area });
    };
    const chosen = [filters.tenure, ...AMOUNTS.map((name) => filters[name])].filter(Boolean).length;

    const bar = (
        <View className="gap-3">
            <View className={clsx("min-h-12 flex-row items-center gap-2 rounded-control pl-4", view === "map" ? "bg-paper" : "bg-surface")} style={view === "map" ? lift : undefined}>
                <Icon name="magnifying-glass" color="mutedForeground" size={20} />
                <TextInput
                    accessibilityLabel={t("find.area")}
                    placeholder={t("find.area")}
                    placeholderTextColor={colors.mutedForeground}
                    value={area}
                    onChangeText={setArea}
                    onSubmitEditing={search}
                    onBlur={search}
                    inputMode="search"
                    returnKeyType="search"
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={80}
                    className="min-w-0 flex-1 self-stretch py-3 text-base font-normal text-foreground outline-none"
                />
                {area ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("find.clearArea")}
                        onPress={() => {
                            setArea("");
                            change({ area: "" });
                        }}
                        className="h-12 w-10 items-center justify-center active:opacity-60"
                    >
                        <Icon name="x-bold" color="mutedForeground" size={18} />
                    </Pressable>
                ) : null}
                <View>
                    <IconButton icon="sliders-horizontal" label={t("find.filters")} onPress={() => router.push({ pathname: "/filters", params: { tenure, minPrice, maxPrice, minSize, maxSize } })} />
                    {chosen > 0 ? <View className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-primary" /> : null}
                </View>
            </View>
            <Chips<Purpose | "any">
                label={t("find.purpose")}
                onMap={view === "map"}
                value={filters.purpose ?? "any"}
                onChange={(purpose) => change({ purpose: purpose === "any" ? null : purpose })}
                options={[{ value: "any", label: t("find.any") }, ...PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))]}
            />
        </View>
    );
    const turn = (
        <Press accessibilityRole="button" onPress={() => setView(view === "map" ? "list" : "map")} className="min-h-12 flex-row items-center gap-2 rounded-control bg-foreground px-4 active:opacity-85" style={lift}>
            <Icon name={view === "map" ? "list-checks" : "map-trifold"} color="onPrimary" size={20} />
            <Text className="text-sm font-medium text-on-primary">{t(view === "map" ? "find.list" : "find.map")}</Text>
        </Press>
    );
    const narrowed = chosen > 0 || Boolean(filters.purpose) || Boolean(filters.area);
    const none =
        found?.length === 0 ? (
            <View className="gap-3">
                <EmptyState title={t("find.emptyTitle")} body={t("find.emptyBody")}>{view === "map" ? null : <Photo name="farm" height={200} />}</EmptyState>
                {narrowed ? (
                    <Button
                        kind="secondary"
                        label={t("find.clear")}
                        onPress={() => {
                            setArea("");
                            change({ area: "", purpose: null });
                            router.setParams(NO_MORE);
                        }}
                    />
                ) : null}
            </View>
        ) : null;
    const wrong = failed ? <ErrorState offline old={Boolean(found)} onRetry={retry} /> : null;

    if (view === "map") {
        return (
            <View className="flex-1 bg-soft">
                {/* Back on an Android phone goes to the list, not out of the app. */}
                {Platform.OS === "android" ? <PhoneBack onBack={() => setView("list")} /> : null}
                {found ? <AreaMap areas={found.flatMap(toArea)} label={t("find.map")} over={{ top: top + 128, bottom: overTabs(bottom) + 200 }} onOpen={openListing} /> : null}
                <View pointerEvents="box-none" className="absolute inset-x-0 top-0 w-full max-w-[640px] gap-3 self-center px-4" style={{ paddingTop: top + spacing[3] }}>
                    {bar}
                </View>
                <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 gap-2" style={{ paddingBottom: overTabs(bottom) + spacing[2] }}>
                    <View pointerEvents="box-none" className="flex-row items-center justify-between px-4">
                        <Explain icon="info" title={t("find.general")} body={t("find.mapNote")}>
                            <View className="min-h-12 flex-row items-center gap-2 rounded-control bg-paper px-4" style={lift}>
                                <Icon name="info" size={20} />
                                <Text className="text-sm font-medium text-foreground">{t("find.general")}</Text>
                            </View>
                        </Explain>
                        {turn}
                    </View>
                    {found?.length ? <ListingSlider listings={found} /> : <View className="px-4 py-2">{wrong || none ? <View className="rounded-panel bg-paper px-4">{wrong ?? none}</View> : <Loading shape="listingCard" />}</View>}
                </View>
            </View>
        );
    }
    return (
        <View className="flex-1">
            <Screen tab title={t("find.title")} onRefresh={reload} action={<Explain icon="info" title={t("find.orderTitle")} body={t("find.order")} />}>
                {bar}
                {wrong}
                {!found && !failed ? <Loading shape="listings" /> : null}
                {none}
                {found?.length ? (
                    <View className="gap-8 pb-14">
                        {found.map((listing) => (
                            <ListingRow key={listing.id} listing={listing} />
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
        </View>
    );
}
