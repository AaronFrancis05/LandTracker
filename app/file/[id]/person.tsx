import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";

import { KeptNote } from "@/components/KeptNote";
import { NoLandFile } from "@/components/NotFound";
import { Button, Chips, Hint, Screen, Section, TextField, type FieldRef } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { newId } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { RELATIONS, type Person, type Relation } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";

/** Adds someone to a land file, or changes what is written about them. */
export default function PersonPage() {
    const { personId } = useLocalSearchParams<{ personId?: string }>();
    const land = useLandFile();
    if (!land) return <NoLandFile />;
    return <Form fileId={land.file.id} person={land.people.find((one) => one.id === personId)} />;
}

function Form({ fileId, person }: { fileId: string; person?: Person }) {
    const { store } = useApp();
    const { value: form, change, restored, clear, startAgain } = useDraft(
        `${fileId}:person${person ? `:${person.id}` : ""}`,
        () => ({ name: person?.name ?? "", phone: person?.phone ?? "", note: person?.note ?? "", relation: person?.relation ?? ("seller" as Relation) }),
        JSON.stringify(person ?? null),
    );
    const set = (part: Partial<typeof form>) => change((now) => ({ ...now, ...part }));
    const [nameError, setNameError] = useState<string | null>(null);
    const nameField = useRef<FieldRef>(null);
    const { busy, error, run } = useAction();
    const save = () => {
        if (!form.name.trim()) {
            nameField.current?.focus();
            return setNameError(t("people.nameNeeded"));
        }
        void run(async () => {
            await store.savePerson({ id: person?.id ?? newId(), land_file_id: fileId, name: form.name.trim(), relation: form.relation, phone: form.phone.trim() || null, note: form.note.trim() || null });
            await clear();
            router.back();
        });
    };
    const remove = () =>
        run(async () => {
            if (!person || !(await confirm(t("people.remove", { name: person.name }), t("common.delete")))) return;
            await clear();
            await store.removePerson(person);
            router.back();
        });
    return (
        <Screen back title={person ? person.name : t("people.add")} error={Boolean(error)} footer={<Button label={t("common.save")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <Section title={t("people.relation")}>
                <Chips label={t("people.relation")} value={form.relation} onChange={(relation) => set({ relation })} options={RELATIONS.map((value) => ({ value, label: t(`relation.${value}`) }))} />
            </Section>
            <TextField
                ref={nameField}
                label={t("people.name")}
                placeholder={t("example.name")}
                maxLength={80}
                error={nameError}
                value={form.name}
                onChangeText={(name) => {
                    setNameError(null);
                    set({ name });
                }}
            />
            <TextField label={t("people.phone")} placeholder={t("example.phone")} optional maxLength={30} keyboardType="phone-pad" value={form.phone} onChangeText={(phone) => set({ phone })} />
            <TextField label={t("people.note")} placeholder={t("example.personNote")} optional multiline maxLength={500} value={form.note} onChangeText={(note) => set({ note })} />
            <Hint icon="shield-check">{t("people.tellShort")}</Hint>
            {person ? <Button kind="quiet" danger icon="trash" label={t("people.removeButton")} disabled={busy} onPress={() => void remove()} /> : null}
        </Screen>
    );
}
