import { router } from "expo-router";

import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { Button, ErrorState, Group, Hint, Notice, Row, Screen, type Sign } from "@/components/ui";
import { t } from "@/i18n";
import { MONEY_STEPS, type MoneyStep, type StepState } from "@/lib/helpers/rules";
import type { RequestKind } from "@/lib/helpers/types";

const signs: Record<StepState, Sign> = { done: "done", open: "todo", problem: "stop" };
const CHECK_OF: Partial<Record<MoneyStep, string>> = { search: "registry_search", neighbours: "neighbours", agreement: "written_agreement" };

export default abroadPage(BeforeMoney);

function BeforeMoney({ file, data, money, old, reload }: AbroadProps) {
    const { id } = file;
    const professional = (kind: RequestKind) => {
        const last = data.requests.find((one) => one.kind === kind && one.status !== "cancelled");
        if (last) router.push({ pathname: "/request/[id]", params: { id: last.id } });
        else router.push({ pathname: "/helpers/[kind]", params: { kind, land: id, abroad: "1" } });
    };
    const open = (step: MoneyStep) => () => {
        if (step === "two_visits") return router.push({ pathname: "/abroad/[id]/two", params: { id } });
        if (step === "measured") return professional("surveyor");
        if (step === "advocate") return professional("advocate");
        const checkId = CHECK_OF[step];
        if (checkId) return router.push({ pathname: "/file/[id]/check/[checkId]", params: { id, checkId } });
        router.push({ pathname: "/file/[id]/checks", params: { id } });
    };
    return (
        <Screen back title={t("before.title")} onRefresh={reload} footer={<Button kind="secondary" label={t("before.money")} onPress={() => router.push("/money")} />}>
            {old ? <ErrorState offline old onRetry={() => void reload()} /> : null}
            {money.kind === "stop" ? (
                <Notice tone="stop" title={t("home.stop")}>
                    {t("home.stopBody")}
                </Notice>
            ) : money.kind === "wait" ? (
                <Notice title={t("before.not")}>{t("before.count", { count: money.open, total: MONEY_STEPS.length })}</Notice>
            ) : (
                <Notice tone="done" title={t("home.answered")}>
                    {t("home.answeredBody")}
                </Notice>
            )}
            <Group>
                {MONEY_STEPS.map((step) => {
                    const state = money.steps[step];
                    return <Row key={step} label={t(`before.${step}`)} status={{ sign: signs[state], text: t(`before.${state}`) }} onPress={open(step)} />;
                })}
            </Group>
            <Hint icon="info">{t("before.basis")}</Hint>
            <Hint icon="hand-coins">{t("before.holds")}</Hint>
        </Screen>
    );
}
