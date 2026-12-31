import { router } from "expo-router";

import { Initials } from "@/components/Avatar";
import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { GrantRow } from "@/components/helpers/parts";
import { requestStatus } from "@/components/helpers/requestStatus";
import { Button, Group, Hint, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import type { RequestKind } from "@/lib/helpers/types";

export default abroadPage(Team);

function Team({ file, data, reload }: AbroadProps) {
    const { id } = file;
    const people = data.grants.filter((one) => one.status === "asked" || one.status === "active");
    const person = () => router.push({ pathname: "/abroad/[id]/person", params: { id } });
    const professional = (kind: RequestKind) => {
        const asked = data.requests.filter((one) => one.kind === kind && one.status !== "cancelled");
        const find = () => router.push({ pathname: "/helpers/[kind]", params: { kind, land: id, abroad: "1" } });
        return (
            <Group>
                {asked.length === 0 ? <Row icon={kind === "surveyor" ? "ruler" : "scale"} label={t(`team.${kind}`)} detail={t(`team.${kind}Help`)} status={{ sign: "todo", text: t("team.none") }} onPress={find} /> : null}
                {asked.map((one) => (
                    <Row
                        key={one.id}
                        leading={one.chosen_name ? <Initials name={one.chosen_name} size={46} /> : undefined}
                        icon={kind === "surveyor" ? "ruler" : "scale"}
                        label={one.chosen_name ?? t(`team.${kind}`)}
                        detail={t(`team.${kind}Help`)}
                        status={one.status === "open" && one.answers === 0 ? { sign: "attention", text: t("team.asked") } : requestStatus(one)}
                        onPress={() => router.push({ pathname: "/request/[id]", params: { id: one.id } })}
                    />
                ))}
            </Group>
        );
    };
    return (
        <Screen back large title={t("team.head")} lead={t("team.lead")} onRefresh={reload} footer={<Button label={t("common.next")} onPress={() => router.dismissTo({ pathname: "/abroad/[id]", params: { id } })} />}>
            <Section title={t("team.visit")}>
                <Group>
                    {people.length === 0 ? <Row icon="users" label={t("team.visit")} detail={t("team.visitHelp")} status={{ sign: "todo", text: t("team.none") }} onPress={person} /> : null}
                    {people.map((grant) => (
                        <GrantRow key={grant.id} grant={grant} />
                    ))}
                    {people.length > 0 ? <Row icon="user-plus" label={t("team.another")} onPress={person} /> : null}
                </Group>
            </Section>
            {professional("surveyor")}
            {professional("advocate")}
            <Hint icon="triangle-alert">{t("team.never")}</Hint>
        </Screen>
    );
}
