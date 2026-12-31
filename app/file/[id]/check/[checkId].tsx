import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { DateField } from "@/components/DateField";
import { KeptNote } from "@/components/KeptNote";
import { FromSeller } from "@/components/market/FromSeller";
import { NoLandFile, NotFound } from "@/components/NotFound";
import { ProofList, ProofSheet } from "@/components/ProofList";
import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, Card, Chips, Choices, Disclosure, ErrorNote, Group, Heading, Hint, LargeText, Notice, Pair, Screen, Section, Small, StatusLabel, TextField, TextLink, type FieldRef } from "@/components/ui";
import { checkById } from "@/content/checks";
import type { CheckContent } from "@/content/types";
import { localized, t } from "@/i18n";
import { displayStatus, type CheckStatus } from "@/lib/checks";
import { isVisible } from "@/lib/content";
import { formatDate, today } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { addProof, type ProofSource } from "@/lib/proof";
import { useApp } from "@/lib/session/AppProvider";
import type { CheckResult, LandDocument } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";

export default function CheckScreen() {
    const { checkId } = useLocalSearchParams<{ checkId: string }>();
    const land = useLandFile();
    const check = checkById.get(checkId);
    if (!land) return <NoLandFile />;
    if (!check) return <NotFound />;
    if (!isVisible(check)) {
        return (
            <Screen back title={checkName(checkId)}>
                <Hint icon="clock">{t("check.notReviewed")}</Hint>
            </Screen>
        );
    }
    const saved = land.checks.find((row) => row.check_id === checkId);
    if (saved?.conflict) return <Conflict mine={saved} theirs={saved.conflict} />;
    // A new version means another phone's answer arrived, so the form starts again from it.
    return <AnswerForm key={saved?.version ?? 0} landFileId={land.file.id} check={check} saved={saved} documents={land.documents.filter((document) => document.check_id === checkId)} />;
}

/** The three answers that fit nearly every question. The other two are behind "Something else". */
const ANSWERS = [
    { value: "ok", label: "check.yes" },
    { value: "problem", label: "check.no" },
    { value: "todo", label: "check.notYet" },
] as const;
const means = { ok: "check.meansOk", problem: "check.meansProblem", todo: "check.meansTodo", warning: "check.meansWarning", not_applicable: "check.meansNa" } as const satisfies Record<CheckStatus, string>;

interface AnswerFormProps {
    landFileId: string;
    check: CheckContent;
    saved?: CheckResult;
    documents: LandDocument[];
}

interface Answer {
    status: CheckStatus;
    note: string;
    reason: string;
    checkedBy: string;
    checkedOn: string | null;
}

function AnswerForm({ landFileId, check, saved, documents }: AnswerFormProps) {
    const { store, user, features } = useApp();
    const text = localized(check);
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
    const isOther = status === "warning" || status === "not_applicable";
    const [other, setOther] = useState(isOther);
    const [adding, setAdding] = useState(false);
    const reasonField = useRef<FieldRef>(null);
    const [reasonError, setReasonError] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const { busy: addingBusy, error: addError, run: runAdd } = useAction();

    const add = (source: ProofSource) =>
        void runAdd(async () => {
            if (!user) return;
            const document = await addProof({ userId: user.id, landFileId, checkId: check.id, source });
            if (document) await store.saveDocument(document);
        });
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
        <>
            <Screen
                back
                title={checkName(check.id)}
                error={Boolean(error)}
                footer={
                    <Pair>
                        <Button kind="secondary" icon="camera" label={t("check.addProof")} busy={addingBusy} onPress={() => setAdding(true)} />
                        <Button label={t("common.save")} busy={busy} onPress={save} />
                    </Pair>
                }
            >
                <KeptNote show={restored} onStartAgain={startAgain} />
                <LargeText size="xl" most={1.5} accessibilityRole="header" aria-level={2} className="font-bold text-foreground">
                    {text.question}
                </LargeText>
                <View className="gap-2.5">
                    <Chips
                        look="fill"
                        label={text.question}
                        value={isOther ? null : status}
                        onChange={(next) => {
                            set({ status: next });
                            setOther(false);
                        }}
                        options={ANSWERS.map(({ value, label }) => ({ value, label: t(label) }))}
                    />
                    <Small>{t(means[status])}</Small>
                    {other ? (
                        <Choices
                            value={status}
                            onChange={(next) => set({ status: next })}
                            options={[...(text.warning || status === "warning" ? [{ value: "warning" as CheckStatus, label: t("check.answerWarning"), help: text.warning?.when }] : []), { value: "not_applicable" as CheckStatus, label: t("check.answerNa") }]}
                        />
                    ) : (
                        <View className="items-start">
                            <TextLink label={t("check.other")} onPress={() => setOther(true)} />
                        </View>
                    )}
                </View>
                {status === "not_applicable" ? (
                    <TextField
                        ref={reasonField}
                        label={t("check.reason")}
                        placeholder={t("example.reason")}
                        multiline
                        maxLength={500}
                        error={reasonError}
                        value={reason}
                        onChangeText={(next) => {
                            setReasonError(null);
                            set({ reason: next });
                        }}
                    />
                ) : null}
                {status === "problem" ? (
                    <Notice tone="stop" title={t("result.shortStop")}>
                        {text.ifProblem}
                    </Notice>
                ) : status === "warning" && text.warning ? (
                    <Notice title={t("result.shortCareful")}>{text.warning.then}</Notice>
                ) : null}
                {saved && saved.status !== "todo" && saved.rule_version < check.version ? <Hint icon="refresh">{t("check.changed")}</Hint> : null}

                <Section title={t("check.how")}>
                    <Steps steps={text.howTo} />
                    {check.id === "registry_search" ? <Button kind="secondary" icon="book-open" label={t("check.guide")} onPress={() => router.push({ pathname: "/learn/[id]", params: { id: "search-letter" } })} /> : null}
                    <Hint icon="user-round">{`${t("check.whoToSee")}: ${text.whoToSee}`}</Hint>
                    <DraftNote item={check} />
                </Section>

                {features.marketplace_enabled ? <FromSeller landFileId={landFileId} checkId={check.id} /> : null}

                <Section title={t("check.proof")}>
                    {addError ? <ErrorNote>{addError}</ErrorNote> : null}
                    <ProofList documents={documents} />
                    {documents.length === 0 ? <Small>{t("check.proofHelp")}</Small> : null}
                    {check.id === "seller_identity" ? <Hint icon="lock">{t("check.idWarning")}</Hint> : null}
                </Section>

                {status === "todo" ? null : (
                    <>
                        <TextField label={t("check.by")} placeholder={t("example.checkedBy")} optional maxLength={80} value={checkedBy} onChangeText={(next) => set({ checkedBy: next })} />
                        <DateField label={t("check.on")} value={checkedOn} onChange={(day) => set({ checkedOn: day })} />
                    </>
                )}
                <TextField label={t("check.note")} placeholder={t("example.checkNote")} optional multiline maxLength={2000} value={note} onChangeText={(next) => set({ note: next })} />

                <Group>
                    <Disclosure icon="circle-help" title={t("check.why")}>
                        <Body>{text.why}</Body>
                    </Disclosure>
                    <Disclosure icon="book-open" title={t("check.sources")}>
                        <Body strong>{t(`basis.${check.basis}`)}</Body>
                        <Sources item={check} />
                    </Disclosure>
                </Group>
            </Screen>
            {adding ? <ProofSheet isId={check.id === "seller_identity"} onChoose={add} onClose={() => setAdding(false)} /> : null}
        </>
    );
}

/** The same check was answered on two phones. Only the person can say which one is right. */
function Conflict({ mine, theirs }: { mine: CheckResult; theirs: CheckResult }) {
    const { store } = useApp();
    const land = useLandFile();
    const keep = (which: "mine" | "theirs") => void store.resolveConflict(mine.land_file_id, mine.check_id, which);
    const hasProof = land?.documents.some((document) => document.check_id === mine.check_id) ?? false;
    return (
        <Screen back title={checkName(mine.check_id)}>
            <Notice title={t("check.conflictTitle")}>{t("check.conflictBody")}</Notice>
            {([["mine", mine], ["theirs", theirs]] as const).map(([which, answer]) => (
                <Card key={which}>
                    <View className="gap-1">
                        <Heading>{t(which === "mine" ? "check.conflictMine" : "check.conflictTheirs")}</Heading>
                        <StatusLabel status={displayStatus({ checkId: answer.check_id, status: answer.status, reason: answer.reason }, hasProof)} />
                    </View>
                    {[answer.reason, answer.note, answer.checked_by_name, answer.checked_on && formatDate(answer.checked_on)].map((line, index) => (line ? <Body key={index}>{line}</Body> : null))}
                    <Button kind="secondary" label={t("check.keepThis")} onPress={() => keep(which)} />
                </Card>
            ))}
        </Screen>
    );
}
