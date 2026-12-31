import { router } from "expo-router";
import { useRef, useState } from "react";

import { KeptNote } from "@/components/KeptNote";
import { fromDraft, InterestPart, MorePlace, NumbersPart, PlacePart, sizeError, TenurePart, toDraft, type Draft } from "@/components/LandForm";
import { NoLandFile } from "@/components/NotFound";
import { Button, Group, Screen, Section, TextField, type FieldRef } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";
import type { LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";

export default function EditFile() {
    const land = useLandFile();
    return land ? <Form file={land.file} /> : <NoLandFile />;
}

function Form({ file }: { file: LandFile }) {
    const { store } = useApp();
    const { value: draft, change: setDraft, restored, clear, startAgain } = useDraft<Draft>(`${file.id}:edit`, () => toDraft(file), JSON.stringify(file));
    const titleField = useRef<FieldRef>(null);
    const sizeField = useRef<FieldRef>(null);
    const [titleError, setTitleError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const change = (part: Partial<Draft>) => {
        if (part.title !== undefined) setTitleError(null);
        setDraft((current) => {
            const next = { ...current, ...part };
            if (part.interest === "customary") next.tenure = "customary";
            else if (part.interest && next.tenure === "customary") next.tenure = "unsure";
            return next;
        });
    };
    const save = () => {
        if (!draft.title.trim()) {
            titleField.current?.focus();
            return setTitleError(t("file.titleNeeded"));
        }
        if (sizeError(draft)) return sizeField.current?.focus();
        void run(async () => {
            await store.saveFile(fromDraft(draft));
            await clear();
            router.back();
        });
    };
    return (
        <Screen back title={t("file.edit")} error={Boolean(error)} footer={<Button label={t("common.save")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <TextField ref={titleField} label={t("file.titleLabel")} placeholder={t("example.title")} error={titleError} maxLength={120} value={draft.title} onChangeText={(title) => change({ title })} />
            <PlacePart draft={draft} change={change} />
            <Group>
                <MorePlace draft={draft} change={change} />
            </Group>
            <Section title={t("file.numbers")} help={t("file.numbersHelp")}>
                <NumbersPart draft={draft} change={change} sizeField={sizeField} />
            </Section>
            <Section title={t("file.what")}>
                <InterestPart draft={{ ...draft, tenure: "unsure" }} change={change} />
            </Section>
            {draft.interest === "customary" ? null : (
                <Section title={t("file.tenure")}>
                    <TenurePart draft={draft} change={change} />
                </Section>
            )}
        </Screen>
    );
}
