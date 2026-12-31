import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { openInMaps } from "@/components/LandForm";
import { Sheet, sheetGone } from "@/components/Sheet";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Chips, Choices, EmptyState, ErrorState, Facts, Group, Hint, Notice, Progress, Row, Screen, Section, Small, TextField } from "@/components/ui";
import { HelperCall } from "@/components/video/HelperCall";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatUgx, parseAmount } from "@/lib/format";
import { addTaskPhoto, openTask, saveTask, sendTask, type TaskKey } from "@/lib/helpers/api";
import { kampalaDay, kampalaTime } from "@/lib/helpers/kampala";
import { NEEDED_CORNERS, NEEDED_NEIGHBOURS, taskSteps, type TaskStep } from "@/lib/helpers/rules";
import { VISIT_LIVES, VISIT_PHOTOS, VISIT_ROADS, VISIT_SELLERS, type VisitAnswers, type VisitPhotoKind, type VisitTask } from "@/lib/helpers/types";
import { pick, whereTaken } from "@/lib/proof";
import { openToken } from "@/lib/report/link";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const SIDES = ["north", "south", "east", "west"] as const;
type Side = (typeof SIDES)[number];

/** For the person who goes to the land. Opens from their own link without an account, or inside the app for a company. */
export default function VisitPage() {
    const { task: taskId } = useLocalSearchParams<{ task?: string }>();
    const [token] = useState(openToken);
    const { data: task, failed, reload, retry } = useLoad(useCallback(async () => (taskId ? openTask({ taskId }) : token ? openTask({ token }) : null), [taskId, token]));
    const [step, setStep] = useState<TaskStep | null>(null);
    const [calling, setCalling] = useState(false);
    const [sentTo, setSentTo] = useState<{ name: string | null } | null>(null);
    const head = (
        <Head>
            <title>{t("visitTask.askedPlain")}</title>
            <meta name="robots" content="noindex" />
            <meta name="referrer" content="no-referrer" />
        </Head>
    );
    const back = Boolean(taskId);
    if (sentTo) {
        return (
            <Screen back={back} middle lines="page">
                {head}
                <EmptyState icon="circle-check" title={t("visitTask.sent")} body={sentTo.name ? t("visitTask.sentBody", { name: sentTo.name }) : t("visitTask.sentPlain")} />
            </Screen>
        );
    }
    if (!task) {
        return (
            <Screen back={back} middle={task === null || failed} lines={task === null ? "page" : undefined}>
                {head}
                {failed ? <ErrorState offline onRetry={retry} /> : task === null ? <EmptyState icon="unlink" title={t("link.gone")} body={t("link.goneBody")} /> : <Loading shape="page" />}
            </Screen>
        );
    }
    const key: TaskKey = taskId ? { taskId } : { token };
    if (calling && task.can_video) return <HelperCall taskKey={key} folder={task.folder} owner={task.owner_name ?? t("visitTask.sender")} onEnd={() => (setCalling(false), void reload())} />;
    if (step && step !== "corners") return <Answer key={step} step={step} task={task} taskKey={key} onBack={() => setStep(null)} reload={reload} />;
    return (
        <>
            {head}
            <Tasks task={task} taskKey={key} back={back} reload={reload} onStep={setStep} onCall={() => setCalling(true)} onSent={() => setSentTo({ name: task.owner_name })} />
        </>
    );
}

function Tasks({ task, taskKey, back, reload, onStep, onCall, onSent }: { task: VisitTask; taskKey: TaskKey; back: boolean; reload(): Promise<void>; onStep(step: TaskStep): void; onCall(): void; onSent(): void }) {
    const [choosing, setChoosing] = useState(false);
    const { busy, error, run } = useAction();
    const steps = taskSteps(task);
    const done = steps.filter((one) => one.done).length;
    const corners = task.photos.filter((photo) => photo.kind === "corner").length;
    const owner = task.owner_name;
    const { latitude, longitude } = task.place;
    const photo = (kind: VisitPhotoKind) =>
        void run(async () => {
            const picked = await pick("camera");
            if (!picked) return;
            await addTaskPhoto(taskKey, task.folder, kind, picked, await whereTaken());
            await reload();
        });
    const needCorner = task.asks.includes("corners") && corners < NEEDED_CORNERS;
    const words: Record<TaskStep, string> = {
        corners: t("visitTask.count", { done: corners, total: NEEDED_CORNERS }),
        neighbours: task.neighbours.length === 0 ? t("visitTask.speakTwo") : task.neighbours.length < NEEDED_NEIGHBOURS ? t("visitTask.speakMore") : t("visitTask.spoke", { count: task.neighbours.length }),
        road: task.road ? t(`saw.road.${task.road}`) : t("visitTask.notYet"),
        lives: task.lives_there ? t(`saw.lives.${task.lives_there}`) : t("visitTask.notYet"),
        seller: task.seller_is ? t(`saw.seller.${task.seller_is}`) : t("visitTask.notYet"),
        lc1: task.lc1_met === null ? t("visitTask.notYet") : t(task.lc1_met ? "saw.lc1Met" : "saw.lc1Not"),
        size: task.size_m2 === null ? t("visitTask.notYet") : t("saw.size", { size: task.size_m2 }),
        extra: t(task.extra_answer ? "visitTask.answered" : "visitTask.notYet"),
    };
    const send = async () => {
        if (!(await confirm(t("visitTask.sendConfirm"), t("visitTask.send")))) return;
        void run(async () => {
            await sendTask(taskKey);
            onSent();
        });
    };
    return (
        <>
            <Screen
                back={back}
                large
                title={owner ? t("visitTask.asked", { name: owner }) : t("visitTask.askedPlain")}
                lead={[task.title, `${kampalaDay(task.visit_at)}, ${kampalaTime(task.visit_at)}`].join("\n")}
                error={error}
                onRefresh={reload}
                footer={
                    <>
                        {needCorner ? <Button icon="camera" label={t("visitTask.next")} busy={busy} onPress={() => photo("corner")} /> : null}
                        {task.photos.length > 0 ? <Button kind={needCorner ? "secondary" : "primary"} icon="send" label={t("visitTask.send")} busy={!needCorner && busy} disabled={busy} onPress={() => void send()} /> : null}
                    </>
                }
            >
                <Progress label={t("visitTask.done", { done, total: steps.length })} part={done / steps.length} />
                {task.can_video ? (
                    <Group>
                        <Row acts icon="video" label={t("live.show")} detail={t("live.showHelp", { name: owner ?? t("visitTask.sender") })} disabled={busy} onPress={onCall} />
                    </Group>
                ) : null}
                <Group>
                    {steps.map((one) => (
                        <Row
                            key={one.step}
                            acts={one.step === "corners"}
                            label={t(`visitTask.${one.step}`)}
                            detail={one.step === "extra" ? (task.extra ?? undefined) : undefined}
                            status={{ sign: one.done ? "done" : "todo", text: words[one.step] }}
                            disabled={busy}
                            onPress={() => (one.step === "corners" ? photo("corner") : onStep(one.step))}
                        />
                    ))}
                    <Row acts icon="camera" label={t("visitTask.anyPhoto")} disabled={busy} onPress={() => setChoosing(true)} />
                </Group>
                <Notice title={owner ? t("visitTask.noMoney", { name: owner }) : t("visitTask.noMoneyPlain")} />
                {latitude !== null && longitude !== null ? <Button kind="secondary" icon="map-pin" label={t("file.locationOpen")} onPress={() => void openInMaps(latitude, longitude)} /> : null}
                {task.price_ugx === null ? null : <Facts items={[{ label: t("visitTask.price"), value: formatUgx(task.price_ugx) }]} />}
                {task.messages && task.messages.length > 0 ? (
                    <Section title={t("visitTask.messages")}>
                        {task.messages.map((message, index) => (
                            <View key={index} className="gap-0.5">
                                <Small>{message.mine ? (owner ?? task.name) : t("visitTask.seller_")}</Small>
                                <Body>{message.body}</Body>
                            </View>
                        ))}
                    </Section>
                ) : null}
                <Hint icon="map-pin">{t("visitTask.place")}</Hint>
                <Hint icon="lock">{t("visitTask.privacy")}</Hint>
            </Screen>
            {choosing ? (
                <Sheet title={t("visitTask.of")} onClose={() => setChoosing(false)}>
                    <Group>
                        {VISIT_PHOTOS.map((kind) => (
                            <Row
                                key={kind}
                                acts
                                label={t(`visitPhoto.${kind}`)}
                                onPress={() => {
                                    setChoosing(false);
                                    void sheetGone().then(() => photo(kind));
                                }}
                            />
                        ))}
                    </Group>
                </Sheet>
            ) : null}
        </>
    );
}

interface AnswerProps {
    step: Exclude<TaskStep, "corners">;
    task: VisitTask;
    taskKey: TaskKey;
    onBack(): void;
    reload(): Promise<void>;
}

/** One question at a time. Each answer is kept at once, so a lost connection loses only the last one. */
function Answer({ step, task, taskKey, onBack, reload }: AnswerProps) {
    const [answers, setAnswers] = useState<Partial<VisitAnswers>>({});
    const [size, setSize] = useState(task.size_m2 === null ? "" : String(task.size_m2));
    const [side, setSide] = useState<Side | null>(null);
    const [words, setWords] = useState("");
    const { busy, error, run } = useAction();
    const now = { ...task, ...answers };
    const set = (next: Partial<VisitAnswers>) => setAnswers((before) => ({ ...before, ...next }));
    const typed = parseAmount(size);
    const wrongSize = size.trim() !== "" && (typed === null || typed < 1);
    const said = words.trim() ? [...task.neighbours, { side: side ? t(`side.${side}`) : "", words: words.trim() }] : null;
    const toSave: Partial<VisitAnswers> = { ...answers, ...(step === "size" && !wrongSize && typed !== null && { size_m2: typed }), ...(said && { neighbours: said }) };
    const save = (more: boolean) =>
        void run(async () => {
            await saveTask(taskKey, toSave);
            await reload();
            if (!more) return onBack();
            setAnswers({});
            setSide(null);
            setWords("");
        });
    const nothing = Object.keys(toSave).length === 0 || wrongSize;
    const titles: Record<AnswerProps["step"], string> = {
        lives: t("visitTask.livesAsk"),
        road: t("visitTask.roadAsk"),
        size: t("visitTask.sizeAsk"),
        seller: t("visitTask.sellerAsk"),
        neighbours: t("visitTask.neighbours"),
        lc1: t("visitTask.lc1Ask"),
        extra: task.extra ?? t("visitTask.extra"),
    };
    const helps: Partial<Record<AnswerProps["step"], string>> = { size: t("visitTask.sizeHelp"), seller: t("visitTask.sellerHelp"), neighbours: t("visitTask.neighbourHelp") };
    const yesNo: { value: "yes" | "no"; label: string }[] = [
        { value: "yes", label: t("answer.yes") },
        { value: "no", label: t("answer.no") },
    ];
    return (
        <Screen
            back
            large
            onBack={onBack}
            title={titles[step]}
            lead={helps[step]}
            error={error}
            footer={
                <>
                    <Button label={t("common.save")} busy={busy} disabled={nothing} onPress={() => save(false)} />
                    {step === "neighbours" ? <Button kind="secondary" label={t("visitTask.neighbourAdd")} disabled={busy || !said} onPress={() => save(true)} /> : null}
                </>
            }
        >
            {step === "lives" ? <Choices value={now.lives_there} onChange={(lives_there) => set({ lives_there })} options={VISIT_LIVES.map((value) => ({ value, label: t(`saw.lives.${value}`) }))} /> : null}
            {step === "road" ? <Choices value={now.road} onChange={(road) => set({ road })} options={VISIT_ROADS.map((value) => ({ value, label: t(`saw.road.${value}`) }))} /> : null}
            {step === "seller" ? <Choices value={now.seller_is} onChange={(seller_is) => set({ seller_is })} options={VISIT_SELLERS.map((value) => ({ value, label: t(`saw.seller.${value}`) }))} /> : null}
            {step === "size" ? <TextField label={t("two.size")} placeholder={t("example.minSize")} after="m²" keyboardType="number-pad" value={size} onChangeText={setSize} maxLength={9} error={wrongSize ? t("visitTask.sizeWrong") : null} /> : null}
            {step === "extra" ? <TextField multiline label={t("visitTask.answered")} placeholder={t("example.note")} value={now.extra_answer ?? ""} onChangeText={(extra_answer) => set({ extra_answer })} maxLength={1000} /> : null}
            {step === "lc1" ? (
                <>
                    <Chips look="fill" label={titles.lc1} value={now.lc1_met === null ? null : now.lc1_met ? "yes" : "no"} onChange={(value) => set({ lc1_met: value === "yes" })} options={yesNo} />
                    {now.lc1_met ? <TextField multiline optional label={t("visitTask.lc1Words")} placeholder={t("example.note")} value={now.lc1_words ?? ""} onChangeText={(lc1_words) => set({ lc1_words })} maxLength={1000} /> : null}
                </>
            ) : null}
            {step === "neighbours" ? (
                <>
                    {task.neighbours.map((one, index) => (
                        <View key={index} className="gap-1 rounded-panel bg-soft p-4.5">
                            {one.side ? <Small>{one.side}</Small> : null}
                            <Text className="text-base font-normal text-foreground">{one.words}</Text>
                        </View>
                    ))}
                    <Section title={t("visitTask.neighbourSide")}>
                        <Chips<Side> look="wrap" label={t("visitTask.neighbourSide")} value={side} onChange={setSide} options={SIDES.map((value) => ({ value, label: t(`side.${value}`) }))} />
                    </Section>
                    <TextField multiline label={t("visitTask.neighbourWords")} placeholder={t("example.note")} value={words} onChangeText={setWords} maxLength={500} />
                    <Section title={t("visitTask.otherBuyer")}>
                        <Chips look="fill" label={t("visitTask.otherBuyer")} value={now.other_buyer === null ? null : now.other_buyer ? "yes" : "no"} onChange={(value) => set({ other_buyer: value === "yes" })} options={yesNo} />
                    </Section>
                </>
            ) : null}
        </Screen>
    );
}
