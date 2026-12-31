import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { FileRow } from "@/components/helpers/FileRow";
import { grantStatus, HelperLog, permissionName, permissionsOf } from "@/components/helpers/parts";
import { openInMaps } from "@/components/LandForm";
import { inNumbers } from "@/components/market/SellSteps";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, Composer, Disclosure, ErrorState, Facts, Group, Hint, Pair, Row, Screen, Section, Small, StatusLine, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDayTime, formatTime, formatUgx, parseAmount } from "@/lib/format";
import { answerClient, clientAnswer, clientMessages, clientPhoto, clientPrice, clientVisit, getClient } from "@/lib/helpers/api";
import type { Client, ClientEnquiry } from "@/lib/helpers/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLoad } from "@/lib/useLoad";

const when = (at: string) => formatDayTime(at);

/** What a company may do for one owner. The database refuses everything that the owner did not turn on. */
export default function ClientScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: client, failed, reload, retry } = useLoad(useCallback(() => getClient(id), [id]));
    const [openId, setOpenId] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    if (!client) return <Screen back title={t("client.title")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    const enquiry = client.enquiries?.find((one) => one.id === openId);
    if (enquiry) return <Talk client={client} enquiry={enquiry} onBack={() => setOpenId(null)} />;
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await work();
            await reload();
        });
    const asked = client.status === "asked";
    const live = client.status === "active";
    const { listing, place, tasks = [], enquiries = [] } = client;
    const status = grantStatus(client);
    return (
        <Screen
            back
            large
            title={asked ? t("client.asks", { name: client.owner_name ?? t("client.owner") }) : client.title}
            lead={[asked ? client.title : "", client.area_name].filter(Boolean).join(", ")}
            onRefresh={reload}
            error={error}
            footer={
                asked ? (
                    <Pair>
                        <Button kind="plain" label={t("client.decline")} disabled={busy} onPress={() => act(() => answerClient(id, false))} />
                        <Button label={t("client.accept")} busy={busy} onPress={() => act(() => answerClient(id, true))} />
                    </Pair>
                ) : undefined
            }
        >
            <StatusLine sign={asked ? "attention" : status.sign}>{asked ? t("job.owner") : status.text}</StatusLine>
            {live ? (
                <Facts
                    items={[
                        ...(client.owner_name ? [{ label: t("client.owner"), value: client.owner_name }] : []),
                        { label: t("listing.sizeLabel"), value: listing ? t("ask.size", { size: listing.size_m2 }) : t("ask.noSize") },
                        ...(listing ? [{ label: t("job.priceLabel"), value: formatUgx(listing.price_ugx) }] : []),
                    ]}
                />
            ) : asked ? null : (
                <Hint icon="ban">{t("client.notLive")}</Hint>
            )}
            {live && !listing && client.side === "owner" ? <Hint icon="tag">{t("client.noListing")}</Hint> : null}
            {live && place && place.latitude !== null && place.longitude !== null ? <Button kind="secondary" icon="navigation" label={t("job.directions")} onPress={() => void openInMaps(place.latitude ?? 0, place.longitude ?? 0)} /> : null}
            {live && client.side === "owner" && client.can_message ? (
                <Section title={t("client.buyers")}>
                    {enquiries.length > 0 ? (
                        <Group>
                            {enquiries.map((one) => (
                                <Row key={one.id} icon="message" label={one.last_message ?? t("messages.start")} detail={t("client.asked", { date: formatDate(one.created_at) })} onPress={() => setOpenId(one.id)} />
                            ))}
                        </Group>
                    ) : (
                        <Small>{t("client.noBuyers")}</Small>
                    )}
                </Section>
            ) : null}
            {live && client.can_visit
                ? enquiries.flatMap(({ visit }) =>
                      visit && (visit.status === "accepted" || visit.status === "proposed")
                          ? [
                                <Card key={visit.id}>
                                    <Body strong>{t(visit.status === "accepted" ? "client.visitOn" : "client.visitAsked", { day: when(visit.visit_at) })}</Body>
                                    {visit.status === "proposed" && visit.from_buyer ? (
                                        <Pair>
                                            <Button small kind="plain" label={t("client.visitNo")} disabled={busy} onPress={() => act(() => clientVisit(id, visit.id, false))} />
                                            <Button small kind="secondary" label={t("client.visitYes")} disabled={busy} onPress={() => act(() => clientVisit(id, visit.id, true))} />
                                        </Pair>
                                    ) : null}
                                </Card>,
                            ]
                          : [],
                  )
                : null}
            {live && tasks.length > 0 ? (
                <Section title={t("client.tasks")}>
                    <Group>
                        {tasks.map((task) => (
                            <Row key={task.id} icon="footprints" label={t("client.taskOn", { day: when(task.visit_at) })} status={task.sent_at ? { sign: "done", text: t("client.taskSent") } : { sign: "attention", text: t("pro.toDo") }} onPress={() => router.push({ pathname: "/visit", params: { task: task.id } })} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            {live && ((client.can_change_price && listing) || client.can_photo) ? (
                <Group>
                    {client.can_photo ? <FileRow label={t("client.photo")} detail={t("client.photoNote")} done={client.log.some((line) => line.action === "photo") ? t("pro.added") : null} disabled={busy} onAdd={(source) => act(() => clientPhoto(id, source))} /> : null}
                    {client.can_change_price && listing ? (
                        <Disclosure icon="tag" title={t("client.price")}>
                            <NewPrice busy={busy} now={listing.price_ugx} onSave={(price) => act(() => clientPrice(id, price))} />
                        </Disclosure>
                    ) : null}
                </Group>
            ) : null}
            {asked || live ? (
                <Section title={t("client.may")}>
                    <Group>
                        {permissionsOf(client.kind).filter((one) => client[one]).map((one) => (
                            <Row key={one} label={permissionName("company", one)} end={<StatusLine sign="done">{t("answer.yes")}</StatusLine>} />
                        ))}
                    </Group>
                    <Small>{`${t("can.ends")}: ${formatDate(client.ends_on)}`}</Small>
                </Section>
            ) : null}
            <Hint icon="hand-coins">{t("client.never")}</Hint>
            {asked ? null : (
                <Section title={t("history.title")}>
                    <HelperLog log={client.log} />
                </Section>
            )}
        </Screen>
    );
}

function NewPrice({ now, busy, onSave }: { now: number; busy: boolean; onSave(price: number): void }) {
    const [text, setText] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const save = async () => {
        const price = parseAmount(text);
        if (!price || price === now) return setWrong(t("sell.priceWrong"));
        if (await confirm(t("client.priceConfirm", { price: formatUgx(price) }), t("client.price"))) onSave(price);
    };
    return (
        <>
            <TextField before="UGX" label={t("client.price")} placeholder={inNumbers(String(now))} value={inNumbers(text)} onChangeText={(next) => (setText(next), setWrong(null))} error={wrong} keyboardType="number-pad" />
            <Button kind="secondary" label={t("common.save")} busy={busy} onPress={() => void save()} />
        </>
    );
}

function Talk({ client, enquiry, onBack }: { client: Client; enquiry: ClientEnquiry; onBack(): void }) {
    const { data: messages, failed, reload, retry } = useLoad(useCallback(() => clientMessages(client.id, enquiry.id), [client.id, enquiry.id]), 10_000);
    const { value: text, change, clear } = useDraft(`client:${enquiry.id}`, () => "");
    const { busy, error, run } = useAction();
    const send = () => {
        if (!text.trim()) return;
        void run(async () => {
            await clientAnswer(client.id, enquiry.id, text);
            change(() => "");
            await clear();
            await reload();
        });
    };
    const from = { buyer: t("messages.buyer"), owner: t("client.owner") } as const;
    return (
        <Screen back startAtEnd onBack={onBack} title={t("messages.buyer")} error={error} footer={<Composer label={t("client.write", { name: client.name })} sendLabel={t("messages.send")} value={text} onChangeText={(next) => change(() => next)} busy={busy} onSend={send} />}>
            <Hint icon="eye">{t("client.reads")}</Hint>
            {failed ? <ErrorState offline old={Boolean(messages)} onRetry={retry} /> : null}
            {!messages && !failed ? <Loading shape="messages" /> : null}
            <View className="grow gap-3.5">
                {messages?.map((message) => {
                    const mine = message.from === "helper";
                    const name = message.from === "helper" ? (message.helper_name ?? client.name) : from[message.from];
                    return (
                        <View key={message.id} className={`max-w-[82%] rounded-[18px] px-4 pb-2.5 pt-3 ${mine ? "self-end rounded-br-[5px] bg-primary" : "self-start rounded-bl-[5px] border border-border bg-paper"}`}>
                            <Text className={`text-xs font-semibold ${mine ? "text-on-dark-muted" : "text-muted-foreground"}`}>{name}</Text>
                            <Text className={`text-base font-normal ${mine ? "text-on-primary" : "text-foreground"}`}>{message.body}</Text>
                            <Text className={`text-right text-xs font-normal ${mine ? "text-on-dark-muted" : "text-muted-foreground"}`}>{`${formatDate(message.created_at)}, ${formatTime(message.created_at)}`}</Text>
                        </View>
                    );
                })}
            </View>
        </Screen>
    );
}
