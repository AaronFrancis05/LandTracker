import { router } from "expo-router";
import { useState } from "react";
import { Platform, Share, Text } from "react-native";

import { Initials } from "@/components/Avatar";
import { NoLandFile } from "@/components/NotFound";
import { Button, Card, EmptyState, ErrorNote, Group, Hint, IconButton, Row, Screen, Section } from "@/components/ui";
import { peopleNotice } from "@/content/people-notice";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { callNumber } from "@/lib/call";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";

export default function People() {
    const land = useLandFile();
    if (!land) return <NoLandFile />;
    const { people } = land;
    const { id } = land.file;
    const open = (personId?: string) => router.push({ pathname: "/file/[id]/person", params: { id, ...(personId && { personId }) } });
    return (
        <Screen
            back
            title={t("people.title")}
            lead={people.length > 0 ? t("people.privacy") : undefined}
            middle={people.length === 0}
            footer={<Button icon="user-plus" label={t("people.add")} onPress={() => open()} />}
        >
            {people.length === 0 ? <EmptyState icon="users" title={t("people.none")} body={t("people.privacy")} /> : null}
            {people.length > 0 ? (
                <Group>
                    {people.map(({ id: personId, name, relation, phone, note }) => (
                        <Row
                            key={personId}
                            leading={<Initials name={name} size={50} />}
                            label={name}
                            detail={[t(`relation.${relation}`), note].filter(Boolean).join(". ")}
                            end={phone ? <IconButton icon="phone" color="primary" size={22} label={t("people.call", { name })} onPress={() => callNumber(phone)} /> : undefined}
                            onPress={() => open(personId)}
                        />
                    ))}
                </Group>
            ) : null}
            {people.length > 0 && isReviewed(peopleNotice) ? <TellThem /> : null}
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
            <Card>
                <Text className="text-base font-normal text-foreground">{message}</Text>
                <Button kind="secondary" icon="share" label={t("people.tellShare")} busy={busy} onPress={() => void run(share)} />
            </Card>
            {copied ? <Hint icon="check">{t("people.tellCopied")}</Hint> : null}
            {error ? <ErrorNote /> : null}
        </Section>
    );
}
