import { useRef, useState } from "react";
import { Platform, Share, View } from "react-native";

import { KeptNote } from "@/components/KeptNote";
import { NoLandFile } from "@/components/NotFound";
import { Body, Button, Choices, EmptyState, ErrorNote, Group, IconButton, Notice, Row, Screen, Section, Small, TextField, type FieldRef } from "@/components/ui";
import { peopleNotice } from "@/content/people-notice";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { newId } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import { RELATIONS, type LandFile, type Person, type Relation } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";

const blank = { name: "", phone: "", note: "", relation: "seller" as Relation };

export default function People() {
    const land = useLandFile();
    return land ? <PeopleOf file={land.file} people={land.people} /> : <NoLandFile />;
}

function PeopleOf({ file, people }: { file: LandFile; people: Person[] }) {
    const { store } = useApp();
    const { value: form, change: setForm, restored, clear, startAgain } = useDraft<typeof blank | null>(`${file.id}:person`, () => null);
    const [nameError, setNameError] = useState<string | null>(null);
    const nameField = useRef<FieldRef>(null);
    const { busy, error, run } = useAction();
    const set = (part: Partial<typeof blank>) => setForm((now) => ({ ...(now ?? blank), ...part }));
    const close = () => {
        setNameError(null);
        startAgain();
    };

    const add = () => {
        if (!form?.name.trim()) {
            nameField.current?.focus();
            return setNameError(t("people.nameNeeded"));
        }
        void run(async () => {
            await store.savePerson({
                id: newId(), land_file_id: file.id, name: form.name.trim(), relation: form.relation,
                phone: form.phone.trim() || null, note: form.note.trim() || null,
            });
            await clear();
            startAgain();
        });
    };
    const remove = async (person: Person) => {
        if (await confirm(t("people.remove", { name: person.name }), t("common.delete"))) await store.removePerson(person);
    };

    return (
        <Screen
            back
            onBack={form ? close : undefined}
            title={t("people.title")}
            error={Boolean(error)}
            footer={
                form ? (
                    <>
                        <Button label={t("common.save")} busy={busy} onPress={add} />
                        <Button kind="quiet" label={t("common.cancel")} onPress={close} />
                    </>
                ) : (
                    <Button icon="user-plus" label={t("people.add")} onPress={() => setForm(() => blank)} />
                )
            }
        >
            <Notice icon="lock-simple">{t("people.privacy")}</Notice>
            {people.length === 0 && !form ? <EmptyState icon="users" title={t("people.none")} /> : null}
            {people.length > 0 ? (
                <Group>
                    {people.map((person) => (
                        <View key={person.id} className="flex-row items-center gap-3 py-3 pl-4 pr-1">
                            <View className="flex-1">
                                <Body>{person.name}</Body>
                                <Small>{[t(`relation.${person.relation}`), person.phone].filter(Boolean).join(", ")}</Small>
                                {person.note ? <Small>{person.note}</Small> : null}
                            </View>
                            <IconButton icon="trash" label={`${t("common.delete")}: ${person.name}`} onPress={() => void remove(person)} />
                        </View>
                    ))}
                </Group>
            ) : null}
            {form ? (
                <View className="gap-6">
                    <KeptNote show={restored} onStartAgain={close} />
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
                    <Section title={t("people.relation")}>
                        <Choices value={form.relation} onChange={(relation) => set({ relation })} options={RELATIONS.map((value) => ({ value, label: t(`relation.${value}`) }))} />
                    </Section>
                    <TextField label={t("people.phone")} placeholder={t("example.phone")} optional maxLength={30} keyboardType="phone-pad" value={form.phone} onChangeText={(phone) => set({ phone })} />
                    <TextField label={t("people.note")} placeholder={t("example.note")} optional multiline maxLength={500} value={form.note} onChangeText={(note) => set({ note })} />
                </View>
            ) : null}
            {people.length > 0 && !form && isReviewed(peopleNotice) ? <TellThem /> : null}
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
                <View className="p-4">
                    <Body>{message}</Body>
                </View>
                <Row acts icon="share-network" label={t("people.tellShare")} disabled={busy} onPress={() => void run(share)} />
            </Group>
            {copied ? <Notice icon="check-circle">{t("people.tellCopied")}</Notice> : null}
            {error ? <ErrorNote /> : null}
        </Section>
    );
}
