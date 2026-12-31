import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Platform, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AreaMap } from "@/components/map/AreaMap";
import { ListingOnMap, ListingRow } from "@/components/market/ListingRow";
import { Press } from "@/components/motion";
import { Sheet } from "@/components/Sheet";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Chips, EmptyState, ErrorState, Icon, IconButton, overTabs, PhoneBack, Screen, Small } from "@/components/ui";
import { colors, shadows, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { NO_FILTERS, PAGE_SIZE, searchListings, type SearchFilters } from "@/lib/market/api";
import { toArea } from "@/lib/market/area";
import { AMOUNTS, NO_MORE, readMore, type MoreParams } from "@/lib/market/filters";
import { addAlert } from "@/lib/market/selling";
import { PURPOSES, type Purpose } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

export default function FindLand() {
    const { top, bottom } = useSafeAreaInsets();
    const [here, setHere] = useState<Pick<SearchFilters, "area" | "purpose">>(NO_FILTERS);
    const { tenure = "", minPrice = "", maxPrice = "", minSize = "", maxSize = "" } = useLocalSearchParams<Partial<MoreParams>>();
    const filters = useMemo<SearchFilters>(() => ({ area: here.area, purpose: here.purpose, ...readMore({ tenure, minPrice, maxPrice, minSize, maxSize }) }), [here, tenure, minPrice, maxPrice, minSize, maxSize]);
    const [area, setArea] = useState("");
    const [view, setView] = useState<"list" | "map">("list");
    const [asked, setAsked] = useState(false);
    const [chosenId, setChosenId] = useState<string | null>(null);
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
    const places = useMemo(() => found?.flatMap(toArea) ?? [], [found]);
    // The first place is open when the map opens, so there is always a card that belongs to a green sign.
    const firstPlace = places[0]?.id;
    const onMap = found?.find((listing) => listing.id === chosenId && places.some((place) => place.id === chosenId)) ?? found?.find((listing) => listing.id === firstPlace);

    const isMap = view === "map";
    const more = () => router.push({ pathname: "/filters", params: { tenure, minPrice, maxPrice, minSize, maxSize, area: here.area, purpose: here.purpose ?? "" } });
    const bar = (
        <View className="gap-3.5">
            <View className="min-h-14 flex-row items-center rounded-[16px] border border-border bg-paper pl-4.5 pr-1.5" style={isMap ? shadows.float : shadows.button}>
                <Icon name="search" color="mutedForeground" size={23} />
                <TextInput
                    accessibilityLabel={t("find.area")}
                    placeholder={t("find.area")}
                    placeholderTextColor={colors.placeholder}
                    value={area}
                    onChangeText={setArea}
                    onSubmitEditing={search}
                    onBlur={search}
                    inputMode="search"
                    returnKeyType="search"
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={80}
                    className="ml-3 min-w-0 flex-1 self-stretch py-3 text-base font-normal text-foreground outline-none"
                />
                {area ? (
                    <IconButton
                        icon="x"
                        size={20}
                        color="mutedForeground"
                        label={t("find.clearArea")}
                        onPress={() => {
                            setArea("");
                            change({ area: "" });
                        }}
                    />
                ) : null}
                <View>
                    <IconButton icon="list" size={23} label={t("find.filters")} onPress={more} />
                    {chosen > 0 ? <View className="absolute right-1.5 top-1.5 h-3 w-3 rounded-full border-2 border-paper bg-primary" /> : null}
                </View>
            </View>
            <Chips<Purpose | "any">
                look="slide"
                label={t("find.purpose")}
                value={filters.purpose ?? "any"}
                onChange={(purpose) => change({ purpose: purpose === "any" ? null : purpose })}
                options={[{ value: "any", label: t("find.any") }, ...PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))]}
            />
        </View>
    );
    const turn = (
        <Press accessibilityRole="button" onPress={() => setView(isMap ? "list" : "map")} className="min-h-12 flex-row items-center gap-2 rounded-control bg-primary px-5 active:bg-primary-pressed" style={shadows.float}>
            <Icon name={isMap ? "list-rows" : "map"} color="onPrimary" size={21} />
            <Text className="text-base font-semibold text-on-primary">{t(isMap ? "find.list" : "find.map")}</Text>
        </Press>
    );
    const narrowed = chosen > 0 || Boolean(filters.purpose) || Boolean(filters.area);
    const clear = () => {
        setArea("");
        change({ area: "", purpose: null });
        router.setParams(NO_MORE);
    };
    const empty = found?.length === 0;
    const none = empty ? <EmptyState icon="search" title={t(narrowed ? "find.emptyTitle" : "find.noneTitle")} body={t(narrowed ? "find.emptyBody" : "find.noneBody")} /> : null;
    const wrong = failed ? <ErrorState offline old={Boolean(found)} onRetry={retry} /> : null;
    const { busy, error, run } = useAction();
    const tell = () =>
        void run(async () => {
            await addAlert(filters);
            router.push("/alerts");
        });
    const saved = (
        <>
            <IconButton icon="bell" size={26} label={t("alert.title")} onPress={() => router.push("/alerts")} />
            <IconButton icon="heart" size={27} label={t("saved.title")} onPress={() => router.push("/saved")} />
        </>
    );

    if (isMap && !empty) {
        return (
            <View className="flex-1 bg-soft">
                {/* Back on an Android phone goes to the list, not out of the app. */}
                {Platform.OS === "android" ? <PhoneBack onBack={() => setView("list")} /> : null}
                {found ? <AreaMap areas={places} chosen={firstPlace} label={t("find.map")} over={{ top: top + 136, bottom: overTabs(bottom) + 200 }} onOpen={setChosenId} /> : null}
                <View pointerEvents="box-none" className="absolute inset-x-0 top-0 w-full max-w-page self-center px-5.5" style={{ paddingTop: top + spacing[2] }}>
                    {bar}
                </View>
                <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 w-full max-w-page gap-3.5 self-center px-5.5" style={{ paddingBottom: overTabs(bottom) + spacing[3] }}>
                    <View pointerEvents="box-none" className="flex-row items-center justify-between gap-3">
                        <Press accessibilityRole="button" onPress={() => setAsked(true)} className="min-h-10.5 justify-center rounded-field bg-paper px-3.5 active:opacity-85" style={shadows.float}>
                            <Text className="text-sm font-semibold text-foreground">{t("find.general")}</Text>
                        </Press>
                        {turn}
                    </View>
                    {onMap ? <ListingOnMap listing={onMap} /> : wrong ? <View className="rounded-panel bg-paper px-4">{wrong}</View> : found ? null : <Loading shape="listingCard" />}
                </View>
                {asked ? (
                    <Sheet title={t("find.general")} onClose={() => setAsked(false)}>
                        <Body>{t("find.mapNote")}</Body>
                    </Sheet>
                ) : null}
            </View>
        );
    }
    return (
        <View className="flex-1">
            <Screen tab title={t("find.title")} onRefresh={reload} action={saved} error={error}
                footer={
                    empty ? (
                        <>
                            <Button icon="bell" label={t("alert.add")} busy={busy} onPress={tell} />
                            {narrowed ? <Button kind="secondary" label={t("alert.change")} onPress={more} /> : null}
                            {narrowed ? <Button kind="quiet" label={t("find.clear")} onPress={clear} /> : null}
                        </>
                    ) : undefined
                }
            >
                {bar}
                {wrong}
                {!found && !failed ? <Loading shape="listings" /> : null}
                {none}
                {found?.length ? (
                    <View className="gap-6 pb-16">
                        {found.map((listing) => (
                            <ListingRow key={listing.id} listing={listing} />
                        ))}
                        {found.length === pages * PAGE_SIZE ? <Button kind="secondary" label={t("find.more")} onPress={() => setPages(pages + 1)} /> : null}
                        <Small center>{t("find.order")}</Small>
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
