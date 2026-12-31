import { router } from "expo-router";
import { useState } from "react";

import { SELL_STEPS } from "@/components/market/SellSteps";
import { ChoiceCards, Button, Group, Hint, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { shortPlace } from "@/lib/landFile";
import { useApp, useStore } from "@/lib/session/AppProvider";

const NEW = "new";

/** Every listing starts from a land file, so buyers can see what was checked. */
export default function SellStart() {
    const files = useStore().files().filter((file) => !file.archived_at);
    const [chosen, setChosen] = useState(files[0]?.id ?? NEW);
    const { features } = useApp();
    // Help is for land that is already in the app, so new land is added first.
    const help = (kind: "company" | "surveyor") => () => (chosen === NEW ? router.push("/file/new") : router.push({ pathname: "/helpers/[kind]", params: { kind, land: chosen } }));
    const next = () => (chosen === NEW ? router.replace("/file/new") : router.replace({ pathname: "/file/[id]/sell", params: { id: chosen } }));
    return (
        <Screen back large step={{ at: 1, total: SELL_STEPS, back: false }} title={t("sell.which")} lead={t("sell.whichHelp")} footer={<Button label={t("common.next")} onPress={next} />}>
            <ChoiceCards
                label={t("sell.which")}
                value={chosen}
                onChange={setChosen}
                options={[...files.map((file) => ({ value: file.id, label: file.title, help: shortPlace(file) || undefined, icon: "map" as const })), { value: NEW, label: t("sell.newLand"), help: t("sell.newLandHelp"), icon: "plus" as const }]}
            />
            {features.helpers_enabled ? (
                <Section title={t("sell.needHelp")}>
                    <Group>
                        <Row icon="building" label={t("sell.companySells")} detail={t("sell.companySellsHelp")} onPress={help("company")} />
                        <Row icon="ruler" label={t("sell.measureFirst")} detail={t("sell.measureFirstHelp")} onPress={help("surveyor")} />
                    </Group>
                </Section>
            ) : null}
            <Hint>{t("sell.notProof")}</Hint>
        </Screen>
    );
}
