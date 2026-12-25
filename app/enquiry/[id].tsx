import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { openInMaps } from "@/components/LandForm";
import { openListing } from "@/components/market/ListingRow";
import { Body, Button, Card, Choices, Composer, Disclosure, ErrorState, Group, IconButton, Loading, Notice, RoundIcon, Row, Screen, Segments, Small, TextField, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { atTime, formatDate, formatTime, parseAmount } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import {
    agreeDeal, answerVisit, changeListing, completeDeal, getEnquiry, makeBuyerFile, messagesOf, myListingFileId, proposeVisit, sendMessage, setBlock, sharePhone, visitsOf,
} from "@/lib/market/api";
import { asksForDeposit } from "@/lib/market/deposit";
import type { Enquiry, Message, Visit } from "@/lib/market/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

interface PartProps {
    enquiry: Enquiry;
    busy: boolean;
    act(work: () => Promise<unknown>): void;
}

export default function EnquiryScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useApp();
    const read = useCallback(async () => {
        const [enquiry, messages, visits] = await Promise.all([getEnquiry(id), messagesOf(id), visitsOf(id)]);
        return { enquiry, messages, visits };
    }, [id]);
    const { data, failed, reload } = useLoad(read, 10_000);
    const { busy, error, run } = useAction();
    const [text, setText] = useState("");
    const [part, setPart] = useState<"messages" | "visit" | "sale" | "contact">("messages");
    if (!data || !user) {
        return <Screen back>{failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : <Loading />}</Screen>;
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
            setText("");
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
            bar={enquiry.area_name}
            action={<IconButton icon="info" label={t("messages.contact")} expanded={part === "contact"} onPress={() => setPart("contact")} />}
            under={<Segments value={part} onChange={(next) => setPart(next)} options={options} />}
            startAtEnd={part === "messages"}
            footer={
                part === "messages" && !enquiry.blocked ? (
                    <Composer label={t("messages.write")} sendLabel={t("messages.send")} value={text} onChangeText={setText} busy={busy} onSend={send} />
                ) : undefined
            }
        >
            {error ? <ErrorState message={error} /> : null}
            {failed ? <Notice tone="warning">{t("common.offline")}</Notice> : null}
            {part === "sale" ? <Sale {...parts} /> : null}
            {part === "visit" ? <Visits {...parts} visits={visits} userId={user.id} /> : null}
            {part === "contact" ? <Contact {...parts} /> : null}
            {part === "messages" ? (
                <>
                    {enquiry.other_phone ? <Phone phone={enquiry.other_phone} /> : <Small>{t("messages.phoneHidden")}</Small>}
                    <Messages messages={messages} userId={user.id} enquiry={enquiry} />
                    {toAnswer ? <Button kind="secondary" icon="calendar-blank" label={t("visit.answerThis")} onPress={() => setPart("visit")} /> : null}
                </>
            ) : null}
        </Screen>
    );
}

function Messages({ messages, userId, enquiry }: { messages: Message[]; userId: string; enquiry: Enquiry }) {
    const other = t(enquiry.i_am === "buyer" ? "messages.seller" : "messages.buyer");
    return (
        <View className="gap-4">
            {messages.length === 0 ? <Body muted>{t("messages.start")}</Body> : null}
            {messages.map((message) => {
                const mine = message.sender_id === userId;
                return (
                    <View key={message.id} className="gap-3">
                        <View className={`max-w-[85%] gap-1 rounded-panel px-4 py-3 ${mine ? "self-end bg-primary" : "self-start bg-surface"}`}>
                            <Text className={`text-base font-sans ${mine ? "text-on-primary" : "text-foreground"}`}>{message.body}</Text>
                            <Text className={`text-sm font-sans ${mine ? "text-on-primary" : "text-muted-foreground"}`}>
                                {`${mine ? t("messages.you") : other}, ${formatDate(message.created_at)} ${formatTime(message.created_at)}`}
                            </Text>
                        </View>
                        {!mine && enquiry.i_am === "buyer" && asksForDeposit(message.body) ? <Notice tone="problem">{t("messages.deposit")}</Notice> : null}
                    </View>
                );
            })}
            {enquiry.blocked ? <Notice>{t("messages.blocked")}</Notice> : null}
        </View>
    );
}

const visitIcon: Partial<Record<Visit["status"], IconName>> = { proposed: "clock", accepted: "check-circle-fill", declined: "prohibit" };

function Visits({ enquiry, busy, act, visits, userId }: PartProps & { visits: Visit[]; userId: string }) {
    const [day, setDay] = useState<string | null>(null);
    const [time, setTime] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const shown = visits.filter((visit) => visit.status !== "cancelled").slice(-3);
    const open = visits.some((visit) => visit.status === "proposed" || visit.status === "accepted");
    const place = enquiry.i_am === "buyer" ? enquiry.place : null;

    const propose = () => {
        const at = day ? atTime(day, time) : null;
        if (!at) return setWrong(t("visit.timeWrong"));
        if (at <= new Date()) return setWrong(t("visit.past"));
        setWrong(null);
        act(() => proposeVisit(enquiry.id, at));
    };
    const cancel = async (visit: Visit) => {
        if (await confirm(t("visit.cancelConfirm"), t("visit.cancel"))) act(() => answerVisit(visit.id, "cancelled"));
    };
    const form = (
        <>
            <DateField label={t("visit.date")} value={day} onChange={setDay} allowFuture />
            <TextField label={t("visit.time")} value={time} onChangeText={setTime} error={wrong} maxLength={5} keyboardType="numbers-and-punctuation" />
            <Button kind="secondary" label={t("visit.propose")} busy={busy} onPress={propose} />
        </>
    );
    return (
        <View className="gap-6">
            {shown.length === 0 ? <Body>{t("visit.none")}</Body> : null}
            {shown.map((visit) => {
                const toAnswer = visit.status === "proposed" && visit.proposed_by !== userId;
                return (
                    <Card key={visit.id}>
                        <View className="flex-row gap-4">
                            <RoundIcon icon={visitIcon[visit.status] ?? "calendar-blank"} />
                            <View className="flex-1 gap-1">
                                <Body strong>{t("visit.on", { date: formatDate(visit.visit_at), time: formatTime(visit.visit_at) })}</Body>
                                <Body muted>{t(`visit.${visit.status}`)}</Body>
                            </View>
                        </View>
                        {toAnswer ? (
                            <>
                                {enquiry.i_am === "seller" ? <Small>{t("visit.acceptWarning")}</Small> : null}
                                <Button label={t("visit.accept")} busy={busy} onPress={() => act(() => answerVisit(visit.id, "accepted"))} />
                                <Button kind="secondary" label={t("visit.decline")} disabled={busy} onPress={() => act(() => answerVisit(visit.id, "declined"))} />
                            </>
                        ) : visit.status === "proposed" || visit.status === "accepted" ? (
                            <Button kind="secondary" label={t("visit.cancel")} disabled={busy} onPress={() => void cancel(visit)} />
                        ) : null}
                    </Card>
                );
            })}
            {place && place.latitude !== null && place.longitude !== null ? (
                <Group>
                    <Row icon="map-pin" label={t("visit.openPlace")} detail={t("file.locationSketch")} onPress={() => void openInMaps(place.latitude ?? 0, place.longitude ?? 0)} />
                </Group>
            ) : null}
            {open ? <Notice icon="users">{t("visit.safety")}</Notice> : null}
            {enquiry.blocked ? null : open ? <Group><Disclosure icon="calendar-blank" title={t("visit.other")}>{form}</Disclosure></Group> : <Card>{form}</Card>}
        </View>
    );
}

function Sale({ enquiry, busy, act }: PartProps) {
    const { syncNow } = useApp();
    const openFile = (id: string) => router.push({ pathname: "/file/[id]", params: { id } });
    const finished = enquiry.stage === "completed";
    if (enquiry.i_am === "seller") {
        return (
            <>
                {finished ? <Notice icon="check-circle-fill">{t("deal.done")}</Notice> : <SellerSale enquiry={enquiry} busy={busy} act={act} />}
                <Small>{t("deal.pay")}</Small>
            </>
        );
    }
    const make = () =>
        act(async () => {
            const id = await makeBuyerFile(enquiry.id);
            await syncNow();
            openFile(id);
        });
    return (
        <Card>
            {finished ? <Body strong>{`${t("deal.done")} ${t("deal.after")}`}</Body> : null}
            <Body strong>{t("deal.buyerTitle")}</Body>
            <Body>{enquiry.buyer_file_id ? t("deal.pay") : t("deal.buyerBody")}</Body>
            {enquiry.buyer_file_id ? (
                <Button label={t("deal.openFile")} onPress={() => openFile(enquiry.buyer_file_id ?? "")} />
            ) : (
                <Button label={t("deal.makeFile")} busy={busy} onPress={make} />
            )}
        </Card>
    );
}

function SellerSale({ enquiry, busy, act }: PartProps) {
    const store = useStore();
    const [price, setPrice] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const [proof, setProof] = useState("");
    const { data: fileId } = useLoad(useCallback(() => myListingFileId(enquiry.listing_id), [enquiry.listing_id]));
    const documents = fileId ? store.documents(fileId) : [];
    const agree = async () => {
        if (await confirm(t("deal.agreeConfirm"), t("deal.agree"))) act(() => agreeDeal(enquiry.id));
    };
    const finish = async () => {
        const amount = parseAmount(price);
        if (!amount) return setWrong(t("sell.priceWrong"));
        setWrong(null);
        if (await confirm(t("deal.finishConfirm"), t("deal.finish"))) act(() => completeDeal(enquiry.id, amount, proof || null));
    };
    return (
        <Group>
            {enquiry.listing_status === "live" ? <Row icon="handshake" label={t("deal.agree")} disabled={busy} onPress={() => void agree()} /> : null}
            {enquiry.listing_status === "under_offer" ? (
                <Row icon="arrows-clockwise" label={t("deal.available")} disabled={busy} onPress={() => act(() => changeListing(enquiry.listing_id, "available"))} />
            ) : null}
            <Disclosure icon="list-checks" title={t("deal.finish")}>
                <TextField label={t("deal.price")} value={price} onChangeText={setPrice} error={wrong} keyboardType="number-pad" />
                <Body strong>{t("deal.proof")}</Body>
                <Small>{t("deal.proofHelp")}</Small>
                <Choices
                    inCard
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

const Phone = ({ phone }: { phone: string }) => <Notice icon="phone">{t("messages.theirPhone", { phone })}</Notice>;

function Contact({ enquiry, busy, act }: PartProps) {
    const [phone, setPhone] = useState("");
    const block = async () => {
        if (enquiry.blocked_by_me) return act(() => setBlock(enquiry.id, false));
        if (await confirm(t("messages.blockConfirm"), t("messages.block"))) act(() => setBlock(enquiry.id, true));
    };
    return (
        <View className="gap-4">
            {enquiry.other_phone ? <Phone phone={enquiry.other_phone} /> : <Body muted>{t("messages.phoneHidden")}</Body>}
            <Group>
                <Row icon="house-line" label={t("messages.see")} onPress={() => openListing(enquiry.listing_id)} />
                {enquiry.my_phone ? (
                    <Row
                        icon="phone"
                        label={t("messages.stopSharing")}
                        detail={enquiry.other_phone ? enquiry.my_phone : t("messages.waitingPhone")}
                        disabled={busy}
                        onPress={() => act(() => sharePhone(enquiry.id, ""))}
                    />
                ) : (
                    <Disclosure icon="phone" title={t("messages.sharePhone")}>
                        <TextField label={t("messages.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
                        <Button kind="secondary" label={t("messages.share")} busy={busy} disabled={!phone.trim()} onPress={() => act(() => sharePhone(enquiry.id, phone))} />
                    </Disclosure>
                )}
                <Row danger icon="prohibit" label={t(enquiry.blocked_by_me ? "messages.unblock" : "messages.block")} disabled={busy} onPress={() => void block()} />
            </Group>
        </View>
    );
}
