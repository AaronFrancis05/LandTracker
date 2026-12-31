import { useState } from "react";
import { Linking, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { DocumentPhoto } from "@/components/LandPhoto";
import { Sheet, sheetGone } from "@/components/Sheet";
import { ErrorNote, Group, Hint, Icon, Row, Small, StatusLine, TextLink } from "@/components/ui";
import { shadows } from "@/constants/theme";
import { t } from "@/i18n";
import { daysBetween, isSearchLetterOld } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { formatDate, today } from "@/lib/format";
import type { ProofSource } from "@/lib/proof";
import { documentUrl } from "@/lib/remote";
import { useApp } from "@/lib/session/AppProvider";
import type { LandDocument } from "@/lib/store/types";

const SOURCES = [
    { source: "camera", label: "check.takePhoto", icon: "camera" },
    { source: "library", label: "check.choosePhoto", icon: "image" },
    { source: "pdf", label: "check.choosePdf", icon: "file-text" },
] as const satisfies { source: ProofSource; label: string; icon: string }[];

/** Where the proof comes from. */
export const ProofSheet = ({ isId, onChoose, onClose }: { isId: boolean; onChoose(source: ProofSource): void; onClose(): void }) => (
    <Sheet title={t("check.addProof")} onClose={onClose}>
        <Group>
            {SOURCES.map(({ source, label, icon }) => (
                <Row
                    key={source}
                    acts
                    icon={icon}
                    label={t(label)}
                    onPress={() => {
                        onClose();
                        void sheetGone().then(() => onChoose(source));
                    }}
                />
            ))}
        </Group>
        {isId ? <Hint icon="lock">{t("check.idWarning")}</Hint> : null}
    </Sheet>
);

/** Each photo or paper that was added, large enough to see what it is. */
export const ProofList = ({ documents }: { documents: LandDocument[] }) => (
    <View className="gap-4">
        {documents.map((document) => (
            <Proof key={document.id} document={document} />
        ))}
    </View>
);

function Proof({ document }: { document: LandDocument }) {
    const { store } = useApp();
    const [failed, setFailed] = useState(false);
    const isPhoto = document.mime_type.startsWith("image/");
    const remove = async () => {
        if (await confirm(t("check.removeProof"), t("common.delete"))) await store.removeDocument(document);
    };
    // A copy on the phone cannot be opened by other apps, so the online copy is used when there is one.
    const open = async () => {
        const link = await documentUrl(document.storage_path).catch(() => document.local_uri);
        if (!link) return setFailed(true);
        await Linking.openURL(link).catch(() => setFailed(true));
    };
    return (
        <View className="gap-3">
            <View className="overflow-hidden rounded-panel bg-done" style={shadows.card}>
                {isPhoto ? (
                    <View className="h-[252px] bg-sage">
                        <DocumentPhoto document={document} label={t("check.proof")} />
                    </View>
                ) : null}
                <View className="min-h-13.5 flex-row items-center gap-2.5 px-4 py-2">
                    <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
                        <Icon name="check" color="onPrimary" size={14} line={3} />
                    </View>
                    <View className="flex-1">
                        <Text className="text-base font-medium text-foreground">{t(isPhoto ? "check.photoSaved" : "check.pdfSaved")}</Text>
                        <Small>{t("check.addedOn", { date: formatDate(document.created_at) })}</Small>
                    </View>
                    {isPhoto ? null : <TextLink label={t("check.openPdf")} onPress={() => void open()} />}
                </View>
            </View>
            {failed ? <ErrorNote offline>{t("common.offline")}</ErrorNote> : null}
            {document.kind === "search_letter" ? <LetterDate document={document} /> : null}
            <View className="items-start">
                <TextLink label={t("check.removeThis")} onPress={() => void remove()} />
            </View>
        </View>
    );
}

function LetterDate({ document }: { document: LandDocument }) {
    const { store } = useApp();
    const { issued_on: issuedOn } = document;
    return (
        <View className="gap-2">
            <DateField label={t("check.issuedOn")} value={issuedOn} onChange={(issued_on) => void store.saveDocument({ ...document, issued_on })} />
            {issuedOn === null ? <StatusLine sign="attention">{t("check.letterNoDate")}</StatusLine> : null}
            {issuedOn && isSearchLetterOld(issuedOn, today()) ? <StatusLine sign="attention">{t("check.letterOld", { days: daysBetween(issuedOn, today()) })}</StatusLine> : null}
        </View>
    );
}
