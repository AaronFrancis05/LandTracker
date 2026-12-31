import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { FadeIn, FadeInDown } from "react-native-reanimated";

import { DateField, TimeField } from "@/components/DateField";
import { openInMaps } from "@/components/LandForm";
import { PhotoOfListing } from "@/components/market/ListingPhoto";
import { openListing, usePageWidth } from "@/components/market/ListingRow";
import { VisitRules } from "@/components/market/VisitRules";
import { CheckRows, whatNext } from "@/components/CheckList";
import { CheckProgress, resultOf, ResultNotice } from "@/components/LandResult";
import { callNumber } from "@/lib/call";
import { Enter } from "@/components/motion";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, Choices, Composer, Disclosure, ErrorState, Group, Heading, Hint, IconButton, Notice, Pair, Row, Screen, Section, Segments, Small, StatusLine, TextField, type Sign } from "@/components/ui";
import { motion } from "@/constants/theme";
import { t } from "@/i18n";
import { knownMe } from "@/lib/account";
import { confirm } from "@/lib/confirm";
import { atTime, formatDate, formatDay, formatTime, formatUgx, formatUgxShort, parseAmount } from "@/lib/format";
import { checkName, proofIds, summarize } from "@/lib/landFile";
import {
    agreeDeal, answerVisit, changeListing, completeDeal, getEnquiry, makeBuyerFile, messagesOf, myListingFileId, proposeVisit, sendMessage, setBlock, sharePhone, visitsOf,
} from "@/lib/market/api";
import { asksForDeposit } from "@/lib/market/deposit";
import { markRead } from "@/lib/market/read";
import { sellerOf } from "@/lib/market/selling";
import type { Enquiry, Message, Visit } from "@/lib/market/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLoad } from "@/lib/useLoad";

interface PartProps {
    enquiry: Enquiry;
    busy: boolean;
    act(work: () => Promise<unknown>): void;
}

export default function EnquiryScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user, store } = useApp();
    const read = useCallback(async () => {
        const [enquiry, messages, visits] = await Promise.all([getEnquiry(id), messagesOf(id), visitsOf(id)]);
        return { enquiry, messages, visits };
    }, [id]);
    const { data, failed, reload, retry } = useLoad(read, 10_000);
    const { busy, error, run } = useAction();
    const { value: text, change: setText, clear } = useDraft(`message:${id}`, () => "");
    const [part, setPart] = useState<"messages" | "visit" | "sale" | "contact">("messages");
    const newest = data?.messages.at(-1)?.created_at;
    useEffect(() => void markRead(store, id, newest), [store, id, newest]);
    // What was there when the page opened does not move. Only a message that comes later does.
    const [opened] = useState(() => Date.now());
    if (!data || !user) {
        return <Screen back>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="messages" />}</Screen>;
    }
    const { enquiry, messages, visits } = data;
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await work();
            await reload();
        });
    const send = () => {
        if (!text.trim()) return;
        act(async () => {
            await sendMessage(id, text);
            setText(() => "");
            await clear();
        });
    };
    const parts = { enquiry, busy, act };
    const toAnswer = visits.some((visit) => visit.status === "proposed" && visit.proposed_by !== user.id);
    const options: { value: typeof part; label: string }[] = [
        { value: "messages", label: t("messages.title") },
        { value: "visit", label: toAnswer ? `${t("visit.title")} (1)` : t("visit.title") },
        { value: "sale", label: t(enquiry.i_am === "buyer" ? "deal.tabChecks" : "deal.tabSale") },
    ];
    return (
        <Screen
            back
            onBack={part === "messages" ? undefined : () => setPart("messages")}
            title={enquiry.area_name}
            header={
                <Pressable accessibilityRole="button" accessibilityHint={t("messages.contact")} onPress={() => setPart("contact")} className="min-h-14.5 flex-1 flex-row items-center gap-3 pl-1 active:opacity-70">
                    <View className="overflow-hidden rounded-thumb">
                        <PhotoOfListing id={enquiry.listing_id} width={46} height={46} />
                    </View>
                    <View className="flex-1">
                        <Text accessibilityRole="header" numberOfLines={1} className="text-lg font-bold text-foreground">
                            {enquiry.area_name}
                        </Text>
                        <Small>{formatUgxShort(enquiry.price_ugx)}</Small>
                    </View>
                </Pressable>
            }
            action={
                enquiry.other_phone ? (
                    <IconButton icon="phone" color="primary" label={t("messages.callThem", { phone: enquiry.other_phone })} onPress={() => void callNumber(enquiry.other_phone ?? "")} />
                ) : (
                    <IconButton icon="info" label={t("messages.contact")} onPress={() => setPart("contact")} />
                )
            }
            under={<Segments value={part} onChange={(next) => setPart(next)} options={options} />}
            startAtEnd={part === "messages"}
            error={error}
            footer={
                part === "messages" && !enquiry.blocked ? (
                    <Composer label={t("messages.write")} sendLabel={t("messages.send")} value={text} onChangeText={(next) => setText(() => next)} busy={busy} onSend={send} />
                ) : undefined
            }
        >
            {failed ? <ErrorState offline old onRetry={retry} /> : null}
            {part === "sale" ? <Sale {...parts} /> : null}
            {part === "visit" ? <Visits {...parts} visits={visits} userId={user.id} /> : null}
            {part === "contact" ? <Contact {...parts} /> : null}
            {part === "messages" ? (
                <>
                    <Messages messages={messages} userId={user.id} enquiry={enquiry} opened={opened} onChecks={() => setPart("sale")} />
                    {toAnswer ? <Button kind="secondary" icon="calendar" label={t("visit.answerThis")} onPress={() => setPart("visit")} /> : null}
                </>
            ) : null}
        </Screen>
    );
}

interface MessagesProps {
    messages: Message[];
    userId: string;
    enquiry: Enquiry;
    /** When the page was opened. */
    opened: number;
    onChecks(): void;
}

function Messages({ messages, userId, enquiry, opened, onChecks }: MessagesProps) {
    const other = t(enquiry.i_am === "buyer" ? "messages.seller" : "messages.buyer");
    return (
        <View className="grow gap-3.5">
            {messages.length === 0 ? <Hint icon="message">{t("messages.start")}</Hint> : null}
            {messages.map((message, index) => {
                const mine = message.sender_id === userId;
                const day = formatDate(message.created_at);
                const before = messages[index - 1];
                const isNew = new Date(message.created_at).getTime() > opened;
                const time = formatTime(message.created_at);
                return (
                    <Enter key={message.id} entering={isNew ? FadeInDown.duration(motion.quick) : undefined}>
                        <View className="gap-3.5">
                            {before && formatDate(before.created_at) === day ? null : <Text className="self-center text-sm font-medium text-muted-foreground">{day}</Text>}
                            <View
                                accessible
                                accessibilityLabel={`${mine ? t("messages.you") : other}, ${time}. ${message.body}`}
                                className={`max-w-[82%] rounded-[18px] px-4 pb-2.5 pt-3 ${mine ? "self-end rounded-br-[5px] bg-primary" : "self-start rounded-bl-[5px] border border-border bg-paper"}`}
                            >
                                {message.helper_name ? <Text className="text-sm font-semibold text-muted-foreground">{t("messages.byHelper", { name: message.helper_name })}</Text> : null}
                                <Text className={`text-base font-normal ${mine ? "text-on-primary" : "text-foreground"}`}>{message.body}</Text>
                                <Text className={`text-right text-xs font-normal ${mine ? "text-on-dark-muted" : "text-muted-foreground"}`}>{time}</Text>
                            </View>
                            {!mine && enquiry.i_am === "buyer" && asksForDeposit(message.body) ? (
                                <Enter entering={isNew ? FadeIn.duration(motion.step) : undefined}>
                                    <Notice
                                        tone="stop"
                                        title={t("messages.depositTitle")}
                                        more={
                                            <Pair>
                                                <Button small label={t("deal.tabChecks")} onPress={onChecks} />
                                                <Button small kind="plain" label={t("messages.report")} onPress={() => router.push({ pathname: "/listing/[id]/report", params: { id: enquiry.listing_id } })} />
                                            </Pair>
                                        }
                                    >
                                        {t("messages.deposit")}
                                    </Notice>
                                </Enter>
                            ) : null}
                        </View>
                    </Enter>
                );
            })}
            {enquiry.blocked ? <Hint icon="ban">{t("messages.blocked")}</Hint> : null}
        </View>
    );
}

const visitSigns: Record<Visit["status"], Sign> = { proposed: "attention", accepted: "done", declined: "stop", cancelled: "attention" };

function Visits({ enquiry, busy, act, visits, userId }: PartProps & { visits: Visit[]; userId: string }) {
    const [day, setDay] = useState<string | null>(null);
    const [time, setTime] = useState("");
    const [wrong, setWrong] = useState<{ day?: string; time?: string }>({});
    const shown = visits.filter((visit) => visit.status !== "cancelled").slice(-3);
    const open = visits.some((visit) => visit.status === "proposed" || visit.status === "accepted");
    const place = enquiry.i_am === "buyer" ? enquiry.place : null;

    const propose = () => {
        const at = day ? atTime(day, time) : null;
        if (!day || !at) return setWrong({ ...(!day && { day: t("visit.dayNeeded") }), ...(!time && { time: t("visit.timeNeeded") }) });
        if (at <= new Date()) return setWrong({ time: t("visit.past") });
        setWrong({});
        act(() => proposeVisit(enquiry.id, at));
    };
    const cancel = async (visit: Visit) => {
        if (await confirm(t("visit.cancelConfirm"), t("visit.cancel"))) act(() => answerVisit(visit.id, "cancelled"));
    };
    const width = usePageWidth();
    const form = (
        <>
            <DateField
                future
                label={t("visit.date")}
                value={day}
                onChange={(next) => {
                    setDay(next);
                    setWrong({});
                }}
                error={wrong.day}
            />
            <TimeField
                label={t("visit.time")}
                value={time}
                onChange={(next) => {
                    setTime(next);
                    setWrong({});
                }}
                error={wrong.time}
            />
            <Button kind="secondary" label={t("visit.propose")} busy={busy} onPress={propose} />
        </>
    );
    return (
        <View className="gap-6">
            <View className="overflow-hidden rounded-photo">
                <PhotoOfListing id={enquiry.listing_id} width={width} height={150} />
            </View>
            {shown.length === 0 ? <Body muted>{t("visit.none")}</Body> : null}
            {shown.map((visit) => {
                const toAnswer = visit.status === "proposed" && visit.proposed_by !== userId;
                return (
                    <View key={visit.id} className="gap-4">
                        <View className="gap-0.5">
                            <View className="flex-row flex-wrap items-center justify-between gap-x-3">
                                <Heading>{formatDay(visit.visit_at)}</Heading>
                                <StatusLine sign={visitSigns[visit.status]}>{t(`visit.${visit.status}`)}</StatusLine>
                            </View>
                            <Body muted>{formatTime(visit.visit_at)}</Body>
                        </View>
                        {visit.status === "accepted" && place && place.latitude !== null && place.longitude !== null ? (
                            <>
                                <Button icon="navigation" label={t("visit.directions")} onPress={() => void openInMaps(place.latitude ?? 0, place.longitude ?? 0)} />
                                <Small>{t("file.locationSketch")}</Small>
                            </>
                        ) : null}
                        {toAnswer ? (
                            <>
                                {enquiry.i_am === "seller" ? <Hint icon="lock">{t("visit.acceptWarning")}</Hint> : null}
                                <Pair>
                                    <Button kind="secondary" label={t("visit.decline")} disabled={busy} onPress={() => act(() => answerVisit(visit.id, "declined"))} />
                                    <Button label={t("visit.accept")} busy={busy} onPress={() => act(() => answerVisit(visit.id, "accepted"))} />
                                </Pair>
                            </>
                        ) : visit.status === "proposed" || visit.status === "accepted" ? (
                            <Button kind="plain" label={t("visit.cancel")} disabled={busy} onPress={() => void cancel(visit)} />
                        ) : null}
                    </View>
                );
            })}
            {open ? <VisitRules /> : null}
            {enquiry.blocked ? null : open ? (
                <Group>
                    <Disclosure icon="calendar" title={t("visit.other")}>
                        {form}
                    </Disclosure>
                </Group>
            ) : (
                <Card>{form}</Card>
            )}
            {open || enquiry.blocked ? null : <VisitRules />}
        </View>
    );
}

function Sale({ enquiry, busy, act }: PartProps) {
    const { syncNow, store: phone } = useApp();
    const store = useStore();
    const openFile = (id: string) => router.push({ pathname: "/file/[id]", params: { id } });
    const finished = enquiry.stage === "completed";
    if (enquiry.i_am === "seller") {
        return (
            <>
                {finished ? <Notice tone="done" title={t("deal.done")} /> : <SellerSale enquiry={enquiry} busy={busy} act={act} />}
                <Hint icon="scale">{t("deal.pay")}</Hint>
            </>
        );
    }
    const make = () =>
        act(async () => {
            const id = await makeBuyerFile(enquiry.id);
            await phone.setMeta(sellerOf(id), enquiry.id);
            await syncNow();
            openFile(id);
        });
    const file = enquiry.buyer_file_id ? store.file(enquiry.buyer_file_id) : undefined;
    const summary = file ? summarize(file, store.checks(file.id), proofIds(store.documents(file.id))) : null;
    const next = summary ? whatNext(summary.lines).slice(0, 3) : [];
    return (
        <>
            {finished ? <Notice tone="done" title={t("deal.done")}>{t("deal.after")}</Notice> : null}
            {file && summary ? (
                <>
                    <ResultNotice words={resultOf(summary)} />
                    <CheckProgress words={resultOf(summary)} />
                    {next.length > 0 ? (
                        <Section title={t("result.nextChecks")} more={{ label: t("result.allCount", { count: summary.lines.length }), onPress: () => router.push({ pathname: "/file/[id]/checks", params: { id: file.id } }) }}>
                            <CheckRows lines={next} onOpen={(checkId) => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: file.id, checkId } })} />
                        </Section>
                    ) : null}
                </>
            ) : (
                <View className="gap-1.5">
                    <Heading>{t("deal.buyerTitle")}</Heading>
                    <Body muted>{t("deal.buyerBody")}</Body>
                </View>
            )}
            {enquiry.buyer_file_id ? <Button label={t("deal.openFile")} onPress={() => openFile(enquiry.buyer_file_id ?? "")} /> : <Button label={t("deal.makeFile")} busy={busy} onPress={make} />}
            <Hint icon="scale">{t("deal.pay")}</Hint>
        </>
    );
}

function SellerSale({ enquiry, busy, act }: PartProps) {
    const store = useStore();
    const [price, setPrice] = useState("");
    const amount = parseAmount(price);
    const [wrong, setWrong] = useState<string | null>(null);
    const [proof, setProof] = useState("");
    const { data: fileId } = useLoad(useCallback(() => myListingFileId(enquiry.listing_id), [enquiry.listing_id]));
    const documents = fileId ? store.documents(fileId) : [];
    const agree = async () => {
        if (await confirm(t("deal.agreeConfirm"), t("deal.agree"))) act(() => agreeDeal(enquiry.id));
    };
    const finish = async () => {
        if (!amount) return setWrong(t("sell.priceWrong"));
        setWrong(null);
        if (await confirm(t("deal.finishConfirm"), t("deal.finish"))) act(() => completeDeal(enquiry.id, amount, proof || null));
    };
    return (
        <Group>
            {enquiry.listing_status === "live" ? <Row icon="handshake" label={t("deal.agree")} disabled={busy} onPress={() => void agree()} /> : null}
            {enquiry.listing_status === "under_offer" ? (
                <Row acts icon="refresh" label={t("deal.available")} disabled={busy} onPress={() => act(() => changeListing(enquiry.listing_id, "available"))} />
            ) : null}
            <Disclosure icon="circle-check" title={t("deal.finish")}>
                <TextField label={t("deal.price")} placeholder={t("example.price")} before="UGX" help={amount ? formatUgx(amount) : undefined} value={price} onChangeText={(text) => (setPrice(text), setWrong(null))} error={wrong} keyboardType="number-pad" />
                <Body strong>{t("deal.proof")}</Body>
                <Small>{t("deal.proofHelp")}</Small>
                <Choices
                    value={proof}
                    onChange={(next) => setProof(next)}
                    options={[
                        { value: "", label: t("deal.noProof") },
                        ...documents.map((document) => ({
                            value: document.id,
                            label: document.check_id ? checkName(document.check_id) : t("check.proof"),
                            help: t("check.addedOn", { date: formatDate(document.created_at) }),
                        })),
                    ]}
                />
                <Button label={t("deal.finish")} busy={busy} onPress={() => void finish()} />
            </Disclosure>
        </Group>
    );
}

function Contact({ enquiry, busy, act }: PartProps) {
    const { store } = useApp();
    const [phone, setPhone] = useState(() => knownMe(store)?.phone ?? "");
    const block = async () => {
        if (enquiry.blocked_by_me) return act(() => setBlock(enquiry.id, false));
        if (await confirm(t("messages.blockConfirm"), t("messages.block"))) act(() => setBlock(enquiry.id, true));
    };
    return (
        <View className="gap-4">
            {enquiry.other_phone ? <Button kind="secondary" icon="phone" label={t("messages.callThem", { phone: enquiry.other_phone })} onPress={() => void callNumber(enquiry.other_phone ?? "")} /> : <Hint icon="lock">{t("messages.phoneHidden")}</Hint>}
            <Group>
                <Row icon="map" label={t("messages.see")} onPress={() => openListing(enquiry.listing_id)} />
                {enquiry.my_phone ? (
                    <Row
                        acts
                        icon="phone-off"
                        label={t("messages.stopSharing")}
                        detail={enquiry.other_phone ? enquiry.my_phone : t("messages.waitingPhone")}
                        disabled={busy}
                        onPress={() => act(() => sharePhone(enquiry.id, ""))}
                    />
                ) : (
                    <Disclosure icon="phone" title={t("messages.sharePhone")}>
                        <TextField label={t("messages.phone")} placeholder={t("example.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
                        <Button kind="secondary" label={t("messages.share")} busy={busy} disabled={!phone.trim()} onPress={() => act(() => sharePhone(enquiry.id, phone))} />
                    </Disclosure>
                )}
                <Row danger icon="ban" label={t(enquiry.blocked_by_me ? "messages.unblock" : "messages.block")} disabled={busy} onPress={() => void block()} />
            </Group>
        </View>
    );
}
