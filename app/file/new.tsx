import { Redirect, router } from "expo-router";
import { useState } from "react";

import { fromDraft, InterestPart, NumbersPart, PlacePart, sizeError, TenurePart, toDraft, type Draft } from "@/components/LandForm";
import { Body, Button, ErrorState, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { emptyFile, newId } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

const STEPS = ["what", "tenure", "where", "who"] as const;

/** One question on each screen. "I am not sure" is always allowed. */
export default function NewFile() {
    const { store, user } = useApp();
    const [draft, setDraft] = useState<Draft>(() => toDraft(emptyFile()));
    const [seller, setSeller] = useState({ name: "", phone: "" });
    const [step, setStep] = useState(0);
    const [titleError, setTitleError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    if (!user) return <Redirect href="/sign-in" />;

    const change = (part: Partial<Draft>) => {
        setTitleError(null);
        setDraft((current) => {
            const next = { ...current, ...part };
            // Customary land is the only type that fits a customary sale, so do not ask twice.
            if (part.interest === "customary") next.tenure = "customary";
            else if (part.interest && next.tenure === "customary") next.tenure = "unsure";
            return next;
        });
    };
    const skipTenure = draft.interest === "customary";
    const move = (by: 1 | -1) => setStep((current) => current + (skipTenure && STEPS[current + by] === "tenure" ? by * 2 : by));
    const next = () => {
        if (STEPS[step] === "where" && !draft.title.trim()) return setTitleError(t("file.titleNeeded"));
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
            router.replace({ pathname: "/file/[id]", params: { id: file.id } });
        });

    const name = STEPS[step];
    return (
        <Screen back={step === 0} title={t(name === "what" ? "file.what" : name === "tenure" ? "file.tenure" : name === "where" ? "file.where" : "file.who")}>
            {name === "what" ? (
                <>
                    <Body muted>{t("file.whatHelp")}</Body>
                    <InterestPart draft={{ ...draft, tenure: "unsure" }} change={change} />
                </>
            ) : null}
            {name === "tenure" ? <TenurePart draft={draft} change={change} /> : null}
            {name === "where" ? (
                <>
                    <PlacePart draft={draft} change={change} error={titleError} />
                    <NumbersPart draft={draft} change={change} />
                </>
            ) : null}
            {name === "who" ? (
                <>
                    <Body muted>{t("file.whoHelp")}</Body>
                    <TextField label={t("file.sellerName")} optional maxLength={80} value={seller.name} onChangeText={(text) => setSeller({ ...seller, name: text })} />
                    <TextField label={t("file.sellerPhone")} optional maxLength={30} keyboardType="phone-pad" value={seller.phone} onChangeText={(text) => setSeller({ ...seller, phone: text })} />
                </>
            ) : null}
            {error ? <ErrorState /> : null}
            {name === "who" ? <Button label={t("file.create")} busy={busy} onPress={() => void create()} /> : <Button label={t("common.next")} onPress={next} />}
            {step > 0 ? <Button kind="secondary" label={t("common.back")} onPress={() => move(-1)} /> : null}
        </Screen>
    );
}
