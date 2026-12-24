import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { DateField } from "@/components/DateField";
import { NotFound } from "@/components/NotFound";
import { ProofList } from "@/components/ProofList";
import { Sources, Steps } from "@/components/Sources";
import { Body, Button, Card, Choices, ErrorState, Heading, Notice, Screen, StatusLabel, TextField } from "@/components/ui";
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
import { useLandFile } from "@/lib/useLandFile";

export default function CheckScreen() {
    const { checkId } = useLocalSearchParams<{ checkId: string }>();
    const land = useLandFile();
    const check = checkById.get(checkId);
    if (!land || !check) return <NotFound />;
    if (!isVisible(check)) {
        return (
            <Screen back title={checkName(checkId)}>
                <Notice icon="time-outline">{t("check.notReviewed")}</Notice>
            </Screen>
        );
    }

    const saved = land.checks.find((row) => row.check_id === checkId);
    const documents = land.documents.filter((document) => document.check_id === checkId);
    const text = localized(check);
    return (
        <Screen back title={checkName(checkId)}>
            <StatusLabel
                status={displayStatus(saved && { checkId, status: saved.status, reason: saved.reason }, documents.length > 0)}
            />
            <Heading>{text.question}</Heading>
            {saved?.conflict ? <Conflict mine={saved} theirs={saved.conflict} /> : null}
            {saved && saved.status !== "todo" && saved.rule_version < check.version ? <Notice tone="warning">{t("check.changed")}</Notice> : null}
            {saved?.status === "problem" ? (
                <Notice icon="warning" tone="destructive">
                    {text.ifProblem}
                </Notice>
            ) : null}
            <Heading>{t("check.why")}</Heading>
            <Body>{text.why}</Body>
            <Heading>{t("check.how")}</Heading>
            <Steps steps={text.howTo} />
            <Heading>{t("check.whoToSee")}</Heading>
            <Body>{text.whoToSee}</Body>
            {checkId === "registry_search" ? (
                <Button kind="secondary" icon="book-outline" label={t("check.guide")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "search-letter" } })} />
            ) : null}
            <ProofList landFileId={land.file.id} checkId={checkId} documents={documents} />
            {/* A new version means another phone's answer arrived, so the form starts again from it. */}
            {saved?.conflict ? null : <AnswerForm key={saved?.version ?? 0} landFileId={land.file.id} check={check} saved={saved} />}
            <Sources item={check} />
        </Screen>
    );
}

const ANSWERS: { value: CheckStatus; label: "check.answerOk" | "check.answerProblem" | "check.answerNa" | "check.answerTodo" }[] = [
    { value: "todo", label: "check.answerTodo" },
    { value: "ok", label: "check.answerOk" },
    { value: "problem", label: "check.answerProblem" },
    { value: "not_applicable", label: "check.answerNa" },
];

function AnswerForm({ landFileId, check, saved }: { landFileId: string; check: CheckContent; saved?: CheckResult }) {
    const { store } = useApp();
    const [status, setStatus] = useState<CheckStatus>(saved?.status ?? "todo");
    const [note, setNote] = useState(saved?.note ?? "");
    const [reason, setReason] = useState(saved?.reason ?? "");
    const [checkedBy, setCheckedBy] = useState(saved?.checked_by_name ?? "");
    const [checkedOn, setCheckedOn] = useState<string | null>(saved ? saved.checked_on : today());
    const [reasonError, setReasonError] = useState<string | null>(null);
    const { busy, error, run } = useAction();

    const save = () => {
        if (status === "not_applicable" && !reason.trim()) return setReasonError(t("check.reasonNeeded"));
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
            router.back();
        });
    };
    return (
        <>
            <Heading>{t("check.answer")}</Heading>
            <Choices value={status} onChange={(next) => setStatus(next)} options={ANSWERS.map(({ value, label }) => ({ value, label: t(label) }))} />
            {status === "not_applicable" ? (
                <TextField
                    label={t("check.reason")}
                    multiline
                    maxLength={500}
                    error={reasonError}
                    value={reason}
                    onChangeText={(text) => {
                        setReasonError(null);
                        setReason(text);
                    }}
                />
            ) : null}
            {status === "todo" ? null : (
                <>
                    <TextField label={t("check.by")} optional maxLength={80} value={checkedBy} onChangeText={setCheckedBy} />
                    <DateField label={t("check.on")} value={checkedOn} onChange={setCheckedOn} />
                </>
            )}
            <TextField label={t("check.note")} optional multiline maxLength={2000} value={note} onChangeText={setNote} />
            {error ? <ErrorState /> : null}
            <Button label={t("common.save")} busy={busy} onPress={save} />
        </>
    );
}

function Conflict({ mine, theirs }: { mine: CheckResult; theirs: CheckResult }) {
    const { store } = useApp();
    const keep = (which: "mine" | "theirs") => void store.resolveConflict(mine.land_file_id, mine.check_id, which);
    return (
        <Card>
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
        </Card>
    );
}
