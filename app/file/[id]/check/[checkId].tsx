import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { View } from "react-native";

import { Standing } from "@/components/CheckMark";
import { DateField } from "@/components/DateField";
import { KeptNote } from "@/components/KeptNote";
import { FromSeller } from "@/components/market/FromSeller";
import { NoLandFile, NotFound } from "@/components/NotFound";
import { ProofList } from "@/components/ProofList";
import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, Card, Choices, Disclosure, Fact, Group, Heading, Notice, Screen, Section, StatusLabel, TextField, type FieldRef } from "@/components/ui";
import { checkById } from "@/content/checks";
import type { CheckContent } from "@/content/types";
import { localized, t } from "@/i18n";
import { displayStatus, type CheckStatus } from "@/lib/checks";
import { isVisible } from "@/lib/content";
import { formatDate, today } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";
import type { CheckResult } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";

export default function CheckScreen() {
    const { checkId } = useLocalSearchParams<{ checkId: string }>();
    const land = useLandFile();
    const { features } = useApp();
    const check = checkById.get(checkId);
    if (!land) return <NoLandFile />;
    if (!check) return <NotFound />;
    if (!isVisible(check)) {
        return (
            <Screen back title={checkName(checkId)}>
                <Notice icon="clock">{t("check.notReviewed")}</Notice>
            </Screen>
        );
    }

    const saved = land.checks.find((row) => row.check_id === checkId);
    const documents = land.documents.filter((document) => document.check_id === checkId);
    const text = localized(check);
    const standing = <Standing status={displayStatus(saved && { checkId, status: saved.status, reason: saved.reason }, documents.length > 0)} />;
    const intro = (
        <>
            <Body>{text.question}</Body>
            {saved && saved.status !== "todo" && saved.rule_version < check.version ? <Notice tone="warning">{t("check.changed")}</Notice> : null}
            {saved?.status === "problem" ? <Notice tone="problem">{text.ifProblem}</Notice> : null}
            {saved?.status === "warning" && text.warning ? <Notice tone="warning">{text.warning.then}</Notice> : null}
            <DraftNote item={check} />
            <Section title={t("check.how")}>
                <Steps steps={text.howTo} />
            </Section>
            {checkId === "registry_search" ? (
                <Button kind="secondary" icon="book-open" label={t("check.guide")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "search-letter" } })} />
            ) : null}
            <Group>
                <Fact label={t("check.whoToSee")}>{text.whoToSee}</Fact>
                <Disclosure title={t("check.why")}>
                    <Body>{text.why}</Body>
                </Disclosure>
                <Disclosure title={t("check.sources")}>
                    <Body strong>{t(`basis.${check.basis}`)}</Body>
                    <Sources item={check} />
                </Disclosure>
            </Group>
            {features.marketplace_enabled ? <FromSeller landFileId={land.file.id} checkId={checkId} /> : null}
            <ProofList landFileId={land.file.id} checkId={checkId} documents={documents} />
        </>
    );
    if (saved?.conflict) {
        return (
            <Screen back top={standing} title={checkName(checkId)}>
                <Conflict mine={saved} theirs={saved.conflict} />
                {intro}
            </Screen>
        );
    }
    // A new version means another phone's answer arrived, so the form starts again from it.
    return (
        <AnswerForm key={saved?.version ?? 0} landFileId={land.file.id} check={check} saved={saved} standing={standing}>
            {intro}
        </AnswerForm>
    );
}

const ANSWERS: { value: CheckStatus; label: "check.answerOk" | "check.answerWarning" | "check.answerProblem" | "check.answerNa" | "check.answerTodo" }[] = [
    { value: "ok", label: "check.answerOk" },
    { value: "warning", label: "check.answerWarning" },
    { value: "problem", label: "check.answerProblem" },
    { value: "not_applicable", label: "check.answerNa" },
    { value: "todo", label: "check.answerTodo" },
];

interface AnswerFormProps {
    landFileId: string;
    check: CheckContent;
    saved?: CheckResult;
    standing: ReactNode;
    children: ReactNode;
}

interface Answer {
    status: CheckStatus;
    note: string;
    reason: string;
    checkedBy: string;
    checkedOn: string | null;
}

function AnswerForm({ landFileId, check, saved, standing, children }: AnswerFormProps) {
    const { store } = useApp();
    const { warning } = localized(check);
    const { value: form, change, restored, clear, startAgain } = useDraft<Answer>(
        `${landFileId}:${check.id}`,
        () => ({
            status: saved?.status ?? "todo", note: saved?.note ?? "", reason: saved?.reason ?? "",
            checkedBy: saved?.checked_by_name ?? "", checkedOn: saved ? saved.checked_on : today(),
        }),
        String(saved?.version ?? 0),
    );
    const { status, note, reason, checkedBy, checkedOn } = form;
    const set = (part: Partial<Answer>) => change((now) => ({ ...now, ...part }));
    const reasonField = useRef<FieldRef>(null);
    const [reasonError, setReasonError] = useState<string | null>(null);
    const { busy, error, run } = useAction();

    const save = () => {
        if (status === "not_applicable" && !reason.trim()) {
            reasonField.current?.focus();
            return setReasonError(t("check.reasonNeeded"));
        }
        void run(async () => {
            await store.saveCheck({
                land_file_id: landFileId,
                check_id: check.id,
                status,
                note: note.trim() || null,
                reason: status === "not_applicable" ? reason.trim() : null,
                checked_by_name: checkedBy.trim() || null,
                checked_on: status === "todo" ? null : checkedOn,
                rule_version: check.version,
            });
            await clear();
            router.back();
        });
    };
    return (
        <Screen back top={standing} title={checkName(check.id)} error={Boolean(error)} footer={<Button label={t("common.save")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            {children}
            <Section title={t("check.answer")}>
                <Choices
                    value={status}
                    onChange={(next) => set({ status: next })}
                    options={ANSWERS.filter(({ value }) => value !== "warning" || warning).map(({ value, label }) => ({ value, label: t(label), help: value === "warning" ? warning?.when : undefined }))}
                />
            </Section>
            {status === "not_applicable" ? (
                <TextField
                    ref={reasonField}
                    label={t("check.reason")}
                    placeholder={t("example.reason")}
                    multiline
                    maxLength={500}
                    error={reasonError}
                    value={reason}
                    onChangeText={(text) => {
                        setReasonError(null);
                        set({ reason: text });
                    }}
                />
            ) : null}
            {status === "todo" ? null : (
                <>
                    <TextField label={t("check.by")} placeholder={t("example.checkedBy")} optional maxLength={80} value={checkedBy} onChangeText={(text) => set({ checkedBy: text })} />
                    <DateField label={t("check.on")} value={checkedOn} onChange={(day) => set({ checkedOn: day })} />
                </>
            )}
            <TextField label={t("check.note")} placeholder={t("example.checkNote")} optional multiline maxLength={2000} value={note} onChangeText={(text) => set({ note: text })} />
        </Screen>
    );
}

function Conflict({ mine, theirs }: { mine: CheckResult; theirs: CheckResult }) {
    const { store } = useApp();
    const keep = (which: "mine" | "theirs") => void store.resolveConflict(mine.land_file_id, mine.check_id, which);
    return (
        <View className="gap-4">
            <Heading>{t("check.conflictTitle")}</Heading>
            <Body>{t("check.conflictBody")}</Body>
            {([["mine", mine], ["theirs", theirs]] as const).map(([which, answer]) => (
                <Card key={which}>
                    <Heading>{t(which === "mine" ? "check.conflictMine" : "check.conflictTheirs")}</Heading>
                    <StatusLabel status={answer.status} />
                    {[answer.reason, answer.note, answer.checked_by_name, answer.checked_on && formatDate(answer.checked_on)].map((line, index) =>
                        line ? <Body key={index}>{line}</Body> : null,
                    )}
                    <Button kind="secondary" label={t("check.keepThis")} onPress={() => keep(which)} />
                </Card>
            ))}
        </View>
    );
}
