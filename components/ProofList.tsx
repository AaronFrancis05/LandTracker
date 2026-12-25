import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";

import { DateField } from "@/components/DateField";
import { Body, ErrorState, Group, Icon, Notice, Row, Section, Small } from "@/components/ui";
import { t } from "@/i18n";
import { daysBetween, isSearchLetterOld } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { formatDate, today } from "@/lib/format";
import { addProof, type ProofSource } from "@/lib/proof";
import { documentUrl } from "@/lib/remote";
import { useApp } from "@/lib/session/AppProvider";
import type { LandDocument } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";

const SOURCES: { source: ProofSource; label: "check.takePhoto" | "check.choosePhoto" | "check.choosePdf"; icon: "camera-outline" | "image-outline" | "document-outline" }[] = [
    { source: "camera", label: "check.takePhoto", icon: "camera-outline" },
    { source: "library", label: "check.choosePhoto", icon: "image-outline" },
    { source: "pdf", label: "check.choosePdf", icon: "document-outline" },
];

export function ProofList({ landFileId, checkId, documents }: { landFileId: string; checkId: string; documents: LandDocument[] }) {
    const { store, user } = useApp();
    const { busy, error, run } = useAction();
    const add = (source: ProofSource) =>
        run(async () => {
            if (!user) return;
            const document = await addProof({ userId: user.id, landFileId, checkId, source });
            if (document) await store.saveDocument(document);
        });
    return (
        <Section title={t("check.proof")}>
            <Body muted>{t("check.proofHelp")}</Body>
            {checkId === "seller_identity" ? <Notice icon="lock-closed-outline">{t("check.idWarning")}</Notice> : null}
            {documents.map((document) => (
                <Proof key={document.id} document={document} />
            ))}
            <Group>
                {SOURCES.map(({ source, label, icon }) => (
                    <Row key={source} icon={icon} disabled={busy} label={t(label)} onPress={() => void add(source)} />
                ))}
            </Group>
            {error ? <ErrorState message={error} /> : null}
        </Section>
    );
}

function Proof({ document }: { document: LandDocument }) {
    const { store } = useApp();
    const [url, setUrl] = useState(document.local_uri ?? null);
    const [failed, setFailed] = useState(false);
    const isLetter = document.kind === "search_letter";

    useEffect(() => {
        if (url) return;
        let current = true;
        documentUrl(document.storage_path).then(
            (link) => current && setUrl(link),
            () => current && setFailed(true),
        );
        return () => {
            current = false;
        };
    }, [url, document.storage_path]);

    const remove = async () => {
        if (await confirm(t("check.removeProof"), t("common.delete"))) await store.removeDocument(document);
    };
    // A copy on the phone cannot be opened by other apps, so the online copy is used when there is one.
    const open = async () => {
        const link = await documentUrl(document.storage_path).catch(() => url);
        if (link) await Linking.openURL(link).catch(() => setFailed(true));
    };
    return (
        <Group>
            <View className="gap-3 p-4">
                {document.mime_type.startsWith("image/") && url ? (
                    <Image source={{ uri: url }} style={{ width: "100%", height: 200 }} contentFit="contain" accessibilityLabel={t("check.proof")} />
                ) : (
                    <View className="flex-row items-center gap-2">
                        <Icon name="document-outline" color="primary" />
                        <Body strong>{document.mime_type === "application/pdf" ? "PDF" : t("check.proof")}</Body>
                    </View>
                )}
                <Small>{t("check.addedOn", { date: formatDate(document.created_at) })}</Small>
                {failed ? <Body muted>{t("common.offline")}</Body> : null}
                {isLetter ? <LetterDate document={document} /> : null}
            </View>
            {document.mime_type === "application/pdf" ? <Row icon="open-outline" label={t("check.openPdf")} onPress={() => void open()} /> : null}
            <Row danger icon="trash-outline" label={t("common.delete")} onPress={() => void remove()} />
        </Group>
    );
}

function LetterDate({ document }: { document: LandDocument }) {
    const { store } = useApp();
    const { issued_on: issuedOn } = document;
    return (
        <View className="gap-3">
            <DateField label={t("check.issuedOn")} value={issuedOn} onChange={(issued_on) => void store.saveDocument({ ...document, issued_on })} />
            {issuedOn === null ? <Notice tone="warning">{t("check.letterNoDate")}</Notice> : null}
            {issuedOn && isSearchLetterOld(issuedOn, today()) ? (
                <Notice icon="time-outline" tone="warning">
                    {t("check.letterOld", { days: daysBetween(issuedOn, today()) })}
                </Notice>
            ) : null}
        </View>
    );
}
