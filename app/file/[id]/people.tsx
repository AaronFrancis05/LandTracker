import { useState } from "react";
import { View } from "react-native";

import { NotFound } from "@/components/NotFound";
import { Body, Button, Card, Choices, EmptyState, ErrorState, Heading, Notice, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { newId } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { RELATIONS, type Person, type Relation } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";

const blank = { name: "", phone: "", note: "", relation: "seller" as Relation };

export default function People() {
    const { store } = useApp();
    const land = useLandFile();
    const [form, setForm] = useState<typeof blank | null>(null);
    const [nameError, setNameError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    if (!land) return <NotFound />;

    const add = () => {
        if (!form?.name.trim()) return setNameError(t("people.nameNeeded"));
        void run(async () => {
            await store.savePerson({
                id: newId(), land_file_id: land.file.id, name: form.name.trim(), relation: form.relation,
                phone: form.phone.trim() || null, note: form.note.trim() || null,
            });
            setForm(null);
        });
    };
    const remove = async (person: Person) => {
        if (await confirm(t("people.remove", { name: person.name }), t("common.delete"))) await store.removePerson(person);
    };

    return (
        <Screen back title={t("people.title")}>
            <Notice icon="lock-closed-outline">{t("people.privacy")}</Notice>
            {land.people.length === 0 && !form ? <EmptyState icon="people-outline" title={t("people.none")} /> : null}
            {land.people.map((person) => (
                <Card key={person.id}>
                    <Heading>{person.name}</Heading>
                    <Body muted>{[t(`relation.${person.relation}`), person.phone].filter(Boolean).join(" · ")}</Body>
                    {person.note ? <Body>{person.note}</Body> : null}
                    <Button kind="danger" label={t("common.delete")} onPress={() => void remove(person)} />
                </Card>
            ))}
            {form ? (
                <View className="gap-4">
                    <TextField
                        label={t("people.name")}
                        maxLength={80}
                        error={nameError}
                        value={form.name}
                        onChangeText={(name) => {
                            setNameError(null);
                            setForm({ ...form, name });
                        }}
                    />
                    <Heading>{t("people.relation")}</Heading>
                    <Choices value={form.relation} onChange={(relation) => setForm({ ...form, relation })} options={RELATIONS.map((value) => ({ value, label: t(`relation.${value}`) }))} />
                    <TextField label={t("people.phone")} optional maxLength={30} keyboardType="phone-pad" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} />
                    <TextField label={t("people.note")} optional multiline maxLength={500} value={form.note} onChangeText={(note) => setForm({ ...form, note })} />
                    <Button label={t("common.save")} busy={busy} onPress={add} />
                    <Button kind="secondary" label={t("common.cancel")} onPress={() => setForm(null)} />
                </View>
            ) : (
                <Button icon="person-add-outline" label={t("people.add")} onPress={() => setForm(blank)} />
            )}
            {error ? <ErrorState /> : null}
        </Screen>
    );
}
