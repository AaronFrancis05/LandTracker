import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { PriceLine } from "@/components/market/PriceLine";
import { Button, Chips, Pair, Screen, Section, TextField, TextLink } from "@/components/ui";
import { t } from "@/i18n";
import type { Tenure } from "@/lib/checks";
import { formatNumber, parseAmount } from "@/lib/format";
import { PAGE_SIZE, searchListings } from "@/lib/market/api";
import { NO_MORE, priceAt, readMore, SIZES, sizeOf, stopOf, TENURES, type MoreParams, type SizeId } from "@/lib/market/filters";
import { PURPOSES } from "@/lib/market/types";

/** Not while somebody still chooses, so it does not cost data for each press. */
const WAIT_MS = 700;

/** More choices for Find land. The button says how much land there is, when that is known. */
export default function Filters() {
    const { area = "", purpose = "", ...before } = useLocalSearchParams<Partial<MoreParams> & { area?: string; purpose?: string }>();
    const [chosen, setChosen] = useState<MoreParams>(() => ({
        tenure: before.tenure ?? "", minPrice: before.minPrice ?? "", maxPrice: before.maxPrice ?? "", minSize: before.minSize ?? "", maxSize: before.maxSize ?? "",
    }));
    const set = (part: Partial<MoreParams>) => setChosen((now) => ({ ...now, ...part }));
    const any = Object.values(chosen).some(Boolean);
    const low = parseAmount(chosen.minPrice);
    const high = parseAmount(chosen.maxPrice);
    const crossed = low !== null && high !== null && low > high;

    const [count, setCount] = useState<{ of: MoreParams; found: number } | null>(null);
    useEffect(() => {
        let current = true;
        const timer = setTimeout(() => {
            searchListings({ area, purpose: PURPOSES.find((one) => one === purpose) ?? null, ...readMore(chosen) }).then(
                (listings) => current && setCount({ of: chosen, found: listings.length }),
                () => undefined,
            );
        }, WAIT_MS);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [area, purpose, chosen]);
    const found = count?.of === chosen ? count.found : null;
    const show = found === null ? t("find.show") : found === 0 ? t("find.showNone") : found === 1 ? t("find.showOne") : t(found < PAGE_SIZE ? "find.showCount" : "find.showMany", { count: found });

    const price = (name: "minPrice" | "maxPrice", label: string) => {
        const amount = parseAmount(chosen[name]);
        // The currency is in the heading, so a large amount is never cut off here.
        return (
            <TextField
                label={label}
                placeholder={t("find.anyPrice")}
                keyboardType="number-pad"
                value={amount ? formatNumber(amount) : chosen[name]}
                onChangeText={(text) => set({ [name]: text.replace(/\D/g, "") })}
            />
        );
    };
    return (
        <Screen
            back
            title={t("find.filters")}
            action={any ? <TextLink label={t("find.clearShort")} onPress={() => setChosen(NO_MORE)} /> : undefined}
            error={crossed ? t("find.crossed") : null}
            footer={<Button label={show} disabled={crossed} onPress={() => router.dismissTo({ pathname: "/find", params: { ...chosen } })} />}
        >
            <Section title={t("find.type")}>
                <Chips<Tenure | "">
                    label={t("find.type")}
                    value={TENURES.find((tenure) => tenure === chosen.tenure) ?? ""}
                    onChange={(tenure) => set({ tenure })}
                    options={[{ value: "", label: t("find.any") }, ...TENURES.map((value) => ({ value, label: t(`find.tenure.${value as "mailo" | "freehold" | "leasehold" | "customary"}`) }))]}
                />
            </Section>
            <Section title={t("find.price")}>
                <PriceLine low={crossed ? 0 : stopOf(low, "low")} high={crossed ? stopOf(null, "high") : stopOf(high, "high")} onChange={(end, stop) => set(end === "low" ? { minPrice: priceAt(stop, end) } : { maxPrice: priceAt(stop, end) })} />
                <Pair>
                    {price("minPrice", t("find.lowest"))}
                    {price("maxPrice", t("find.highest"))}
                </Pair>
            </Section>
            <Section title={t("listing.sizeLabel")}>
                <Chips<SizeId>
                    label={t("listing.sizeLabel")}
                    value={sizeOf(chosen)}
                    onChange={(id) => {
                        const size = SIZES.find((one) => one.id === id);
                        set({ minSize: size?.minSize ?? "", maxSize: size?.maxSize ?? "" });
                    }}
                    options={[{ value: "any", label: t("find.any") }, ...SIZES.map(({ id }) => ({ value: id, label: t(`find.size.${id}`) }))]}
                />
            </Section>
        </Screen>
    );
}
