import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Initials } from "@/components/Avatar";
import { Limits } from "@/components/helpers/parts";
import { NoLandFile } from "@/components/NotFound";
import { Button, Chips, ChoiceCards, Heading, Hint, Screen, Section, Small, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { addPersonHelper } from "@/lib/helpers/api";
import { NOTHING_ALLOWED, type RatingAnswer } from "@/lib/helpers/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

/** Family, a friend or a company that goes to the land for somebody far away. First who, then what they may do. */
export default function Person() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const file = useStore().file(id);
    const { syncNow } = useApp();
    const [kind, setKind] = useState<"person" | "company">("person");
    const [name, setName] = useState("");
    const [relation, setRelation] = useState("");
    const [knows, setKnows] = useState<RatingAnswer | null>(null);
    const [wrong, setWrong] = useState<string | null>(null);
    const [limits, setLimits] = useState(false);
    const [can, setCan] = useState(NOTHING_ALLOWED);
    const [endsOn, setEndsOn] = useState<string | null>(null);
    const [noDay, setNoDay] = useState(false);
    const { busy, error, setError, run } = useAction();
    if (!file) return <NoLandFile />;
    const first = name.trim().split(/\s+/)[0] ?? "";
    if (limits && knows) {
        const save = () => {
            if (!Object.values(can).some(Boolean)) return setError(t("can.nothing"));
            if (!endsOn) return setNoDay(true);
            void run(async () => {
                await syncNow();
                await addPersonHelper(id, { name: name.trim(), relation: relation.trim(), knowsSeller: knows }, can, endsOn);
                router.dismissTo({ pathname: "/abroad/[id]/team", params: { id } });
            });
        };
        return (
            <Screen
                key="limits"
                back
                large
                onBack={() => {
                    setError(null);
                    setLimits(false);
                }}
                title={t("can.titlePerson", { name: first })}
                error={error}
                footer={<Button label={t("can.start")} busy={busy} onPress={save} />}
            >
                <View className="flex-row items-center gap-4">
                    <Initials name={name} size={56} />
                    <View className="flex-1 gap-0.5">
                        <Heading>{name.trim()}</Heading>
                        {relation.trim() ? <Small>{relation.trim()}</Small> : null}
                    </View>
                </View>
                <Limits
                    kind="person"
                    can={can}
                    endsOn={endsOn}
                    endsWrong={noDay && !endsOn ? t("can.endsNeeded") : null}
                    onCan={(next) => {
                        setCan(next);
                        setError(null);
                    }}
                    onEnds={setEndsOn}
                />
                <Hint icon="handshake">{t("can.clear")}</Hint>
                <Hint icon="link">{t("person.link")}</Hint>
            </Screen>
        );
    }
    const next = () => {
        if (kind === "company") return router.push({ pathname: "/helpers/[kind]", params: { kind: "company", land: id, abroad: "1" } });
        if (name.trim().length < 2) return setWrong(t("person.nameNeeded"));
        setLimits(true);
    };
    return (
        <Screen key="who" back large title={t("person.title")} footer={<Button label={t("common.next")} disabled={kind === "person" && !knows} onPress={next} />}>
            <ChoiceCards<"person" | "company">
                label={t("person.title")}
                value={kind}
                onChange={setKind}
                options={[
                    { value: "person", label: t("person.family"), help: t("person.familyHelp"), icon: "users" },
                    { value: "company", label: t("person.company"), help: t("person.companyHelp"), icon: "building" },
                ]}
            />
            {kind === "person" ? (
                <>
                    <TextField label={t("person.name")} placeholder={t("example.name")} value={name} onChangeText={(text) => (setName(text), setWrong(null))} error={wrong} maxLength={80} autoCapitalize="words" autoComplete="off" />
                    <TextField optional label={t("person.relation")} placeholder={t("person.relationExample")} value={relation} onChangeText={setRelation} maxLength={80} />
                    <Section title={t("person.knows")}>
                        <Chips<RatingAnswer> look="fill" label={t("person.knows")} value={knows} onChange={setKnows} options={(["yes", "no", "not_sure"] as const).map((value) => ({ value, label: t(`answer.${value}`) }))} />
                    </Section>
                    {knows === "yes" ? <Hint icon="triangle-alert">{t("person.knowsYes")}</Hint> : null}
                </>
            ) : null}
        </Screen>
    );
}
