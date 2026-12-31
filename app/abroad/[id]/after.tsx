import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { DateField } from "@/components/DateField";
import { LineStep } from "@/components/helpers/parts";
import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Button, ErrorState, Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, today } from "@/lib/format";
import { addPurchaseStep, purchaseSteps, removePurchaseStep } from "@/lib/helpers/api";
import { nextAfter } from "@/lib/helpers/rules";
import { AFTER_STEPS, type AfterStep, type PurchaseStep } from "@/lib/helpers/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const nameOf = (step: AfterStep) => t(step === "title" ? "after.title_" : `after.${step}`);
const helpOf = (step: AfterStep) => (step === "title" ? t("after.titleHelp") : step === "search" ? t("after.searchHelp") : undefined);

/** What still has to happen after the money. The person marks each step themself. */
export default function AfterPay() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const file = useStore().file(id);
    const { data, failed, reload, retry } = useLoad(useCallback(() => purchaseSteps(id), [id]));
    const [openStep, setOpenStep] = useState<AfterStep | null>(null);
    if (!file) return <NoLandFile />;
    const steps = data ?? [];
    const of = (step: AfterStep) => steps.find((one) => one.step === step);
    if (openStep) return <Mark landId={id} step={openStep} done={of(openStep)} onBack={() => setOpenStep(null)} reload={reload} />;
    const next = nextAfter(new Set(steps.map((one) => one.step)));
    const named = of("title");
    return (
        <Screen
            back
            large
            title={t(named ? "after.title" : "after.head")}
            lead={t("after.lead")}
            onRefresh={reload}
            footer={
                <>
                    {named ? <Button label={t("yours.title")} onPress={() => router.push({ pathname: "/abroad/[id]/title", params: { id, on: named.done_on } })} /> : null}
                    <Button kind="secondary" icon="file" label={t("after.paper")} onPress={() => router.push({ pathname: "/file/[id]/checks", params: { id } })} />
                </>
            }
        >
            {failed ? <ErrorState offline old={Boolean(data)} onRetry={retry} /> : null}
            {!data && !failed ? <Loading shape="rows" /> : null}
            {data ? (
                <View>
                    {AFTER_STEPS.map((step, index) => {
                        const done = of(step);
                        const detail = done ? formatDate(done.done_on) : (helpOf(step) ?? t(step === next ? "home.next" : "visitTask.notYet"));
                        return <LineStep key={step} mark={done ? "done" : step === next ? "now" : "todo"} title={nameOf(step)} detail={detail} last={index === AFTER_STEPS.length - 1} onPress={() => setOpenStep(step)} />;
                    })}
                </View>
            ) : null}
            <Hint icon="pencil">{t("after.told")}</Hint>
        </Screen>
    );
}

function Mark({ landId, step, done, onBack, reload }: { landId: string; step: AfterStep; done?: PurchaseStep; onBack(): void; reload(): Promise<void> }) {
    const { syncNow } = useApp();
    const [day, setDay] = useState<string | null>(done?.done_on ?? today());
    const { busy, error, run } = useAction();
    const save = () =>
        day &&
        void run(async () => {
            await syncNow();
            if (done) await removePurchaseStep(done.id);
            await addPurchaseStep(landId, step, day);
            await reload();
            onBack();
        });
    const undo = () =>
        done &&
        void run(async () => {
            await removePurchaseStep(done.id);
            await reload();
            onBack();
        });
    return (
        <Screen
            back
            large
            onBack={onBack}
            title={nameOf(step)}
            lead={helpOf(step)}
            error={error}
            footer={
                <>
                    <Button label={t("common.save")} busy={busy} disabled={!day} onPress={save} />
                    {done ? <Button kind="plain" label={t("after.undo")} disabled={busy} onPress={undo} /> : null}
                </>
            }
        >
            <DateField label={t("after.when")} value={day} onChange={setDay} />
        </Screen>
    );
}
