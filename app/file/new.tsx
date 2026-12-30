import { router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { fromDraft, InterestPart, NumbersPart, PlacePart, sizeError, TenurePart, toDraft, type Draft } from "@/components/LandForm";
import { KeptNote } from "@/components/KeptNote";
import { Fill, StepIn } from "@/components/motion";
import { Body, Button, Screen, Small, TextField, type FieldRef } from "@/components/ui";
import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import { emptyFile, newId } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";

const blank = () => ({ draft: toDraft(emptyFile()), seller: { name: "", phone: "" }, step: 0 });

const STEPS = ["what", "tenure", "where", "numbers", "who"] as const;

/** One question on each screen. "I am not sure" is always allowed. */
export default function NewFile() {
    const { store } = useApp();
    const { value: form, change: setForm, restored, clear, startAgain } = useDraft("new", blank);
    const { draft, seller, step } = form;
    const [back, setBack] = useState(false);
    const [titleError, setTitleError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const titleField = useRef<FieldRef>(null);
    const setSeller = (part: Partial<typeof seller>) => setForm((now) => ({ ...now, seller: { ...now.seller, ...part } }));

    const change = (part: Partial<Draft>) => {
        setTitleError(null);
        setForm((now) => {
            const next = { ...now.draft, ...part };
            // Customary land is the only type that fits a customary sale, so do not ask twice.
            if (part.interest === "customary") next.tenure = "customary";
            else if (part.interest && next.tenure === "customary") next.tenure = "unsure";
            return { ...now, draft: next };
        });
    };
    const skipTenure = draft.interest === "customary";
    const move = (by: 1 | -1) => {
        setBack(by < 0);
        setForm((now) => ({ ...now, step: now.step + (skipTenure && STEPS[now.step + by] === "tenure" ? by * 2 : by) }));
    };
    const next = () => {
        if (STEPS[step] === "where" && !draft.title.trim()) {
            titleField.current?.focus();
            return setTitleError(t("file.titleNeeded"));
        }
        if (sizeError(draft)) return;
        move(1);
    };
    const create = () =>
        run(async () => {
            const file = fromDraft(draft);
            await store.saveFile(file);
            if (seller.name.trim()) {
                await store.savePerson({
                    id: newId(), land_file_id: file.id, name: seller.name.trim(), relation: "seller", phone: seller.phone.trim() || null, note: null,
                });
            }
            await clear();
            router.replace({ pathname: "/file/[id]", params: { id: file.id } });
        });

    const name = STEPS[step];
    const steps = skipTenure ? STEPS.length - 1 : STEPS.length;
    const position = skipTenure && step > 1 ? step : step + 1;
    const titles = { what: "file.what", tenure: "file.tenure", where: "file.where", numbers: "file.numbers", who: "file.who" } as const;
    return (
        <Screen
            key={name}
            back={step === 0}
            onBack={step > 0 ? () => move(-1) : undefined}
            title={t(titles[name ?? "what"])}
            error={Boolean(error)}
            top={<Progress step={position} total={steps} back={back} />}
            footer={
                name === "who" ? (
                    <Button label={t("file.create")} busy={busy} onPress={() => void create()} />
                ) : (
                    <Button label={t("common.next")} onPress={next} />
                )
            }
        >
            <KeptNote show={restored} onStartAgain={startAgain} />
            <StepIn back={back}>
                <View className="gap-6">
                    {name === "what" ? (
                        <>
                            <Body muted>{t("file.whatHelp")}</Body>
                            <InterestPart draft={{ ...draft, tenure: "unsure" }} change={change} />
                        </>
                    ) : null}
                    {name === "tenure" ? <TenurePart draft={draft} change={change} /> : null}
                    {name === "where" ? (
                        <PlacePart draft={draft} change={change} error={titleError} titleField={titleField} />
                    ) : null}
                    {name === "numbers" ? (
                        <>
                            <Body muted>{t("file.numbersHelp")}</Body>
                            <NumbersPart draft={draft} change={change} />
                        </>
                    ) : null}
                    {name === "who" ? (
                        <>
                            <Body muted>{t("file.whoHelp")}</Body>
                            <TextField label={t("file.sellerName")} placeholder={t("example.sellerName")} optional maxLength={80} value={seller.name} onChangeText={(text) => setSeller({ name: text })} />
                            <TextField label={t("file.sellerPhone")} placeholder={t("example.phone")} optional maxLength={30} keyboardType="phone-pad" value={seller.phone} onChangeText={(text) => setSeller({ phone: text })} />
                        </>
                    ) : null}
                </View>
            </StepIn>
        </Screen>
    );
}

function Progress({ step, total, back }: { step: number; total: number; back: boolean }) {
    return (
        <View className="gap-3 pb-6" accessible accessibilityLabel={t("file.step", { step, total })}>
            <View className="flex-row gap-2">
                {Array.from({ length: total }, (_, index) => (
                    <View key={index} className="h-1 flex-1 overflow-hidden rounded-full bg-soft">
                        {/* The line of this step fills, or the line of the step after it empties. */}
                        <Fill from={index < (back ? step + 1 : step - 1) ? 1 : 0} to={index < step ? 1 : 0} style={{ height: "100%", backgroundColor: colors.primary }} />
                    </View>
                ))}
            </View>
            <Small>{t("file.step", { step, total })}</Small>
        </View>
    );
}
