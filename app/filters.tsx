import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { Button, Choices, Screen, Section, TextField } from "@/components/ui";
import { t } from "@/i18n";
import type { Tenure } from "@/lib/checks";
import { formatNumber, parseAmount } from "@/lib/format";
import { AMOUNTS, NO_MORE, TENURES, type MoreParams } from "@/lib/market/filters";

/** More choices for Find land. Nothing is searched before "Show land" is pressed, so each number typed does not cost data. */
export default function Filters() {
    const [chosen, setChosen] = useState<MoreParams>({ ...NO_MORE, ...useLocalSearchParams<Partial<MoreParams>>() });
    const any = Object.values(chosen).some(Boolean);
    return (
        <Screen
            back
            title={t("find.filters")}
            footer={<Button label={t("find.show")} onPress={() => router.dismissTo({ pathname: "/find", params: { ...chosen } })} />}
        >
            <Section title={t("file.tenure")}>
                <Choices<Tenure | "">
                    value={TENURES.find((tenure) => tenure === chosen.tenure) ?? ""}
                    onChange={(tenure) => setChosen({ ...chosen, tenure })}
                    options={[{ value: "", label: t("find.any") }, ...TENURES.map((value) => ({ value, label: t(`tenure.${value}`) }))]}
                />
            </Section>
            {AMOUNTS.map((name) => {
                const amount = parseAmount(chosen[name]);
                return (
                    <TextField
                        key={name}
                        label={t(`find.${name}`)}
                        placeholder={t(`example.${name}`)}
                        help={amount ? formatNumber(amount) : undefined}
                        keyboardType="number-pad"
                        value={chosen[name]}
                        onChangeText={(text) => setChosen({ ...chosen, [name]: text })}
                    />
                );
            })}
            {any ? <Button kind="quiet" label={t("find.clear")} onPress={() => setChosen(NO_MORE)} /> : null}
        </Screen>
    );
}
