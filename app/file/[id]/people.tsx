import { useState } from "react";
import { Platform, Share, View } from "react-native";

import { NotFound } from "@/components/NotFound";
import { Body, Button, Choices, EmptyState, ErrorState, Group, Heading, Icon, Notice, Row, Screen, Section, Small, TextField } from "@/components/ui";
import { peopleNotice } from "@/content/people-notice";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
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
                    <Button icon="person-add-outline" label={t("people.add")} onPress={() => setForm(blank)} />
                )
            }
        >
            <Notice icon="lock-closed-outline">{t("people.privacy")}</Notice>
            {land.people.length === 0 && !form ? <EmptyState title={t("people.none")}><Icon name="people-outline" size={40} color="mutedForeground" /></EmptyState> : null}
            {land.people.map((person) => (
                <Group key={person.id}>
                    <View className="gap-1 px-4 py-3">
                        <Body strong>{person.name}</Body>
                        <Body muted>{[t(`relation.${person.relation}`), person.phone].filter(Boolean).join(", ")}</Body>
                        {person.note ? <Body>{person.note}</Body> : null}
                    </View>
                    <Row danger icon="trash-outline" label={t("common.delete")} onPress={() => void remove(person)} />
                </Group>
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
                </View>
            ) : null}
            {land.people.length > 0 && !form && isVisible(peopleNotice) ? <TellThem /> : null}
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
        <Section title={t("people.tell")}>
            <Body muted>{t("people.tellHelp")}</Body>
            <Group>
                <View className="gap-2 p-4">
                    <Body>{message}</Body>
                    {isReviewed(peopleNotice) ? null : <Small>{t("consent.draft")}</Small>}
                </View>
                <Row icon="share-outline" label={t("people.tellShare")} disabled={busy} onPress={() => void run(share)} />
            </Group>
            {copied ? <Notice icon="checkmark-circle">{t("people.tellCopied")}</Notice> : null}
            {error ? <ErrorState /> : null}
        </Section>
    );
}
