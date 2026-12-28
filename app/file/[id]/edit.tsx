import { router } from "expo-router";
import { useState } from "react";

import { fromDraft, InterestPart, NumbersPart, PlacePart, sizeError, TenurePart, toDraft, type Draft } from "@/components/LandForm";
import { NoLandFile } from "@/components/NotFound";
import { Button, ErrorState, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";
import type { LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";

export default function EditFile() {
    const land = useLandFile();
    return land ? <Form file={land.file} /> : <NoLandFile />;
}

function Form({ file }: { file: LandFile }) {
    const { store } = useApp();
    const [draft, setDraft] = useState<Draft>(() => toDraft(file));
    const [titleError, setTitleError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const change = (part: Partial<Draft>) =>
        setDraft((current) => {
            const next = { ...current, ...part };
            if (part.interest === "customary") next.tenure = "customary";
            else if (part.interest && next.tenure === "customary") next.tenure = "unsure";
            return next;
        });
    const save = () => {
        if (!draft.title.trim()) return setTitleError(t("file.titleNeeded"));
        if (sizeError(draft)) return;
        void run(async () => {
            await store.saveFile(fromDraft(draft));
            router.back();
        });
    };
    return (
        <Screen back title={t("file.edit")} footer={<Button label={t("common.save")} busy={busy} onPress={save} />}>
            {error ? <ErrorState /> : null}
            <PlacePart draft={draft} change={change} error={titleError} />
            <Section title={t("file.what")}>
                <InterestPart draft={{ ...draft, tenure: "unsure" }} change={change} />
            </Section>
            {draft.interest === "customary" ? null : (
                <Section title={t("file.tenure")}>
                    <TenurePart draft={draft} change={change} />
                </Section>
            )}
            <Section title={t("file.numbers")} help={t("file.numbersHelp")}>
                <NumbersPart draft={draft} change={change} />
            </Section>
        </Screen>
    );
}
