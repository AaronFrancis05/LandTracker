import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { LandRow, PickOne } from "@/components/helpers/parts";
import { Photo } from "@/components/Photo";
import { Button, Chips, EmptyState, Group, Hint, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import type { RatingAnswer } from "@/lib/helpers/types";
import { useApp, useStore } from "@/lib/session/AppProvider";

const COUNTRIES = ["uk", "usa", "canada", "uae", "saudi", "qatar", "southAfrica", "kenya", "rwanda", "southSudan", "sweden", "germany", "netherlands", "australia", "other"] as const;
type Country = (typeof COUNTRIES)[number];
interface Answers {
    country: Country;
    citizen: RatingAnswer;
}
const KEPT = "abroad";

/** For people who buy from far away. The two answers stay on this phone and are never sent. */
export default function AbroadStart() {
    const { store } = useApp();
    const view = useStore();
    const kept = view.meta<Answers>(KEPT);
    const [asking, setAsking] = useState(!kept);
    if (asking || !kept) {
        return (
            <Questions
                kept={kept}
                onDone={(answers) => {
                    void store.setMeta(KEPT, answers);
                    setAsking(false);
                    router.push({ pathname: "/abroad/rules", params: { citizen: answers.citizen } });
                }}
            />
        );
    }
    const files = view.files().filter((file) => !file.archived_at);
    return (
        <Screen back large title={t("abroad.which")} lead={t("abroad.whichHelp")} footer={<Button kind={files.length > 0 ? "secondary" : "primary"} icon="plus" label={t("sell.newLand")} onPress={() => router.push("/file/new")} />}>
            {files.length === 0 ? <EmptyState icon="map" title={t("help.choose")} body={t("help.chooseHelp")} /> : null}
            {files.map((file) => (
                <LandRow key={file.id} file={file} onPress={() => router.push({ pathname: "/abroad/[id]", params: { id: file.id } })} />
            ))}
            <Group>
                <Row icon="scale" label={t("abroad.rules")} onPress={() => router.push({ pathname: "/abroad/rules", params: { citizen: kept.citizen } })} />
                <Row icon="pencil" label={t("abroad.change")} onPress={() => setAsking(true)} />
            </Group>
        </Screen>
    );
}

function Questions({ kept, onDone }: { kept?: Answers; onDone(answers: Answers): void }) {
    const [country, setCountry] = useState<Country | null>(kept?.country ?? null);
    const [citizen, setCitizen] = useState<RatingAnswer | null>(kept?.citizen ?? null);
    return (
        <Screen back photo={<Photo name="panel" height={230} />} title={t("abroad.title")} lead={t("abroad.lead")} footer={<Button label={t("common.next")} disabled={!country || !citizen} onPress={() => country && citizen && onDone({ country, citizen })} />}>
            <PickOne<Country> icon="globe" label={t("abroad.where")} value={country} onChange={setCountry} options={COUNTRIES.map((value) => ({ value, label: t(`country.${value}`) }))} />
            <Section title={t("abroad.citizen")}>
                <Chips<RatingAnswer> look="fill" label={t("abroad.citizen")} value={citizen} onChange={setCitizen} options={(["yes", "no", "not_sure"] as const).map((value) => ({ value, label: t(`answer.${value}`) }))} />
            </Section>
            <View className="gap-3">
                <Hint icon="clock">{t("abroad.times")}</Hint>
                <Hint icon="lock">{t("abroad.kept")}</Hint>
            </View>
        </Screen>
    );
}
