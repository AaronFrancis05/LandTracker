import { useState } from "react";
import { Platform, Share, View } from "react-native";

import { NoLandFile } from "@/components/NotFound";
import { Body, Button, Choices, EmptyState, ErrorState, Group, IconButton, Notice, RoundIcon, Row, Screen, Section, Small, TextField } from "@/components/ui";
import { peopleNotice } from "@/content/people-notice";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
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
    if (!land) return <NoLandFile />;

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
        <Screen
            back
            title={t("people.title")}
            footer={
                form ? (
                    <>
                        <Button label={t("common.save")} busy={busy} onPress={add} />
                        <Button kind="quiet" label={t("common.cancel")} onPress={() => setForm(null)} />
                    </>
                ) : (
                    <Button icon="user-plus" label={t("people.add")} onPress={() => setForm(blank)} />
                )
            }
        >
            <Notice icon="lock-simple">{t("people.privacy")}</Notice>
            {land.people.length === 0 && !form ? <EmptyState icon="users" title={t("people.none")} /> : null}
            {land.people.map((person) => (
                <View key={person.id} className="flex-row items-start gap-4 rounded-panel bg-surface p-5">
                    <RoundIcon icon="user" />
                    <View className="flex-1 gap-1">
                        <Body strong>{person.name}</Body>
                        <Small>{[t(`relation.${person.relation}`), person.phone].filter(Boolean).join(", ")}</Small>
                        {person.note ? <Body>{person.note}</Body> : null}
                    </View>
                    <IconButton kind="onPhoto" icon="trash" label={`${t("common.delete")}: ${person.name}`} onPress={() => void remove(person)} />
                </View>
            ))}
            {form ? (
                <View className="gap-6">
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
                    <Section title={t("people.relation")}>
                        <Choices value={form.relation} onChange={(relation) => setForm({ ...form, relation })} options={RELATIONS.map((value) => ({ value, label: t(`relation.${value}`) }))} />
                    </Section>
                    <TextField label={t("people.phone")} optional maxLength={30} keyboardType="phone-pad" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} />
                    <TextField label={t("people.note")} optional multiline maxLength={500} value={form.note} onChangeText={(note) => setForm({ ...form, note })} />
                </View>
            ) : null}
            {land.people.length > 0 && !form && isReviewed(peopleNotice) ? <TellThem /> : null}
            {error ? <ErrorState /> : null}
        </Screen>
    );
}

/** The people recorded here did not sign up, so the user is given the words to tell them. */
function TellThem() {
    const [copied, setCopied] = useState(false);
    const { busy, error, run } = useAction();
    const message = localized(peopleNotice);
    const share = async () => {
        if (Platform.OS === "web" && !navigator.share) {
            await navigator.clipboard.writeText(message);
            setCopied(true);
        } else await Share.share({ message });
    };
    return (
        <Section title={t("people.tell")} help={t("people.tellHelp")}>
            <Group>
                <View className="p-5">
                    <Body>{message}</Body>
                </View>
                <Row icon="share-network" label={t("people.tellShare")} disabled={busy} onPress={() => void run(share)} />
            </Group>
            {copied ? <Notice icon="check-circle-fill">{t("people.tellCopied")}</Notice> : null}
            {error ? <ErrorState /> : null}
        </Section>
    );
}
