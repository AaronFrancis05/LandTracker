import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

import { Initials } from "@/components/Avatar";
import { PhotoGrid } from "@/components/helpers/PhotoGrid";
import { SurveyPlan } from "@/components/market/SurveyPlan";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { NotFound } from "@/components/NotFound";
import { Photo } from "@/components/Photo";
import { Sheet, sheetGone } from "@/components/Sheet";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Choices, EmptyState, ErrorState, Facts, Group, Heading, Hint, Notice, Pair, Row, Screen, Section, Small, StatusLine, TextField, Title } from "@/components/ui";
import { t } from "@/i18n";
import { knownMe } from "@/lib/account";
import { callNumber } from "@/lib/call";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDay, formatDayTime, formatNumber, formatTime, formatUgx } from "@/lib/format";
import { addGuest, cancelRequest, changeGuest, chooseOffer, getRequest, putSurveyOnListing, removeGuest } from "@/lib/helpers/api";
import { INCLUDES, type Guest, type HelperRequest, type Offer } from "@/lib/helpers/types";
import { signedUrl } from "@/lib/market/api";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

interface PartProps {
    request: HelperRequest;
    reload(): Promise<void>;
}

/** One question to surveyors or advocates: their prices, then the day, then what came of it. */
export default function RequestScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: request, failed, reload, retry } = useLoad(useCallback(() => getRequest(id), [id]));
    if (request === null) return <NotFound />;
    if (!request) return <Screen back title={t("ask.title")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    const parts = { request, reload };
    if (request.status === "done") return <Done {...parts} />;
    if (request.status === "booked") return <Booked {...parts} />;
    return <Offers {...parts} />;
}

/** What is not in the price is said too, since that is what a low price hides. */
function getsWords({ includes }: Offer, kind: HelperRequest["kind"]): string {
    const missing = INCLUDES[kind].filter((one) => !includes.some((given) => given === one));
    const has = includes.map((one, index) => (index === 0 ? t(`gets.${one}`) : t(`gets.${one}`).toLowerCase())).join(", ");
    return [`${has}.`, missing.length > 0 && t("req.without", { list: missing.map((one) => t(`gets.${one}`).toLowerCase()).join(", ") })].filter(Boolean).join(" ");
}

function Offers({ request, reload }: PartProps) {
    const { store } = useApp();
    const { busy, error, run } = useAction();
    const answered = request.offers.filter((offer) => offer.status === "offered").sort((a, b) => (a.price_ugx ?? 0) - (b.price_ugx ?? 0));
    const others = request.offers.filter((offer) => offer.status !== "offered");
    const [picked, setPicked] = useState<string | null>(null);
    const [giving, setGiving] = useState(false);
    const [phone, setPhone] = useState(() => request.my_phone ?? knownMe(store)?.phone ?? "");
    const [wrong, setWrong] = useState<string | null>(null);
    const chosen = answered.find((offer) => offer.id === picked);
    const cancel = async () => {
        if (await confirm(t("req.cancelConfirm"), t("req.cancel"))) {
            void run(async () => {
                await cancelRequest(request.id);
                await reload();
            });
        }
    };
    if (request.status === "cancelled") {
        return (
            <Screen back title={t(`work.${request.work}`)}>
                <EmptyState icon="ban" title={t("req.cancelled")} />
            </Screen>
        );
    }
    if (giving && chosen) {
        const choose = () => {
            if (phone.replace(/\D/g, "").length < 9) return setWrong(t("req.phoneNeeded"));
            void run(async () => {
                await chooseOffer(chosen.id, phone.trim());
                await reload();
            });
        };
        return (
            <Screen back large onBack={() => setGiving(false)} title={t("req.phone")} lead={t("req.phoneHelp", { name: chosen.name })} error={error} footer={<Button label={t("req.choose", { name: chosen.name })} busy={busy} onPress={choose} />}>
                <TextField icon="phone" label={t("req.phone")} placeholder={t("example.phone")} value={phone} onChangeText={(text) => (setPhone(text), setWrong(null))} error={wrong} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
                <Facts
                    items={[
                        { label: t("req.agreed"), value: formatUgx(chosen.price_ugx ?? 0) },
                        ...(chosen.visit_at ? [{ label: t("ask.when"), value: formatDayTime(chosen.visit_at) }] : []),
                    ]}
                />
                <Hint icon="map-pin">{t(request.kind === "advocate" ? "req.reading" : "req.showsPlace")}</Hint>
                <Hint icon="receipt">{t(request.kind === "advocate" ? "req.payAdvocate" : "req.payFirm")}</Hint>
            </Screen>
        );
    }
    const asked = request.offers.length;
    return (
        <Screen
            back
            large
            title={answered.length === 0 ? t("req.noAnswers") : answered.length === 1 ? t("req.answer") : t("req.answers", { count: answered.length })}
            lead={answered.length > 0 ? t("req.prices") : asked === 1 ? t("req.waitingOne") : t("req.waiting", { count: asked })}
            onRefresh={reload}
            error={error}
            footer={chosen ? <Button label={t("req.choose", { name: chosen.name })} onPress={() => setGiving(true)} /> : undefined}
        >
            <View accessibilityRole="radiogroup" className="gap-3">
                {answered.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} gets={getsWords(offer, request.kind)} selected={offer.id === picked} onPress={() => setPicked(offer.id)} />
                ))}
            </View>
            {answered.length > 1 ? <Hint icon="info">{t("req.low")}</Hint> : null}
            {others.length > 0 ? (
                <Group>
                    {others.map((offer) => (
                        <Row key={offer.id} leading={<Initials name={offer.name} size={42} />} label={offer.name} detail={t(offer.status === "declined" ? "req.no" : offer.status === "lost" ? "req.lost" : "req.notYet")} />
                    ))}
                </Group>
            ) : null}
            <Group>
                <Row danger icon="ban" label={t("req.cancel")} disabled={busy} onPress={() => void cancel()} />
            </Group>
        </Screen>
    );
}

const OfferCard = ({ offer, gets, selected, onPress }: { offer: Offer; gets: string; selected: boolean; onPress(): void }) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} onPress={onPress} className={selected ? "gap-1.5 rounded-panel border-2 border-primary bg-selected p-4 active:opacity-80" : "m-px gap-1.5 rounded-panel border border-border bg-paper p-4 active:opacity-80"}>
        <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
            <Text className="shrink text-base font-semibold text-foreground">{offer.name}</Text>
            <Text className="text-xl font-bold text-foreground">{formatNumber(offer.price_ugx ?? 0)}</Text>
        </View>
        {offer.visit_at ? <Body>{formatDayTime(offer.visit_at)}</Body> : null}
        <Small>{gets}</Small>
    </Pressable>
);

const guestSigns = { invited: "attention", coming: "done", not_coming: "stop" } as const;

function Booked({ request, reload }: PartProps) {
    const chosen = request.offers.find((offer) => offer.status === "chosen");
    const [adding, setAdding] = useState(false);
    const [openId, setOpenId] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const surveyor = request.kind === "surveyor";
    const phone = chosen?.phone;
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await sheetGone();
            await work();
            await reload();
        });
    if (adding) {
        return (
            <AddGuest
                onBack={() => setAdding(false)}
                onAdd={async (kind, name) => {
                    await addGuest(request.id, kind, name);
                    await reload();
                    setAdding(false);
                }}
            />
        );
    }
    const guest = request.guests.find((one) => one.id === openId);
    const set = (one: Guest, state: Guest["state"]) => () => {
        setOpenId(null);
        act(() => changeGuest(one.id, state));
    };
    const call = phone ? <Button kind={surveyor ? "secondary" : "primary"} icon="phone" label={t("helper.call")} onPress={() => void callNumber(phone)} /> : null;
    const invite = surveyor ? <Button icon="user-plus" label={t("req.invite")} onPress={() => setAdding(true)} /> : null;
    return (
        <Screen back title={t(surveyor ? "req.day" : "req.advocate")} photo={surveyor ? <Photo name="survey" height={190} /> : undefined} ownTitle={surveyor} error={error} onRefresh={reload} footer={call && invite ? <Pair>{call}{invite}</Pair> : (call ?? invite)}>
            <View className="gap-1">
                <View className="flex-row flex-wrap items-center justify-between gap-x-3">
                    <Title size="2xl">{chosen?.visit_at ? formatDay(chosen.visit_at) : (chosen?.name ?? "")}</Title>
                    <StatusLine sign="done">{t("req.booked")}</StatusLine>
                </View>
                {chosen?.visit_at ? <Body muted>{t("req.with", { time: formatTime(chosen.visit_at), name: chosen.name })}</Body> : null}
            </View>
            {surveyor ? (
                <Section title={t("req.who")} help={t("req.guestsLead")}>
                    <Group>
                        <Row icon="user" label={t("req.you")} />
                        {request.guests.map((one) => (
                            <Row key={one.id} icon={one.kind === "lc1" ? "landmark" : "users"} label={one.name} detail={t(`guest.${one.kind}`)} status={{ sign: guestSigns[one.state], text: t(`guest.${one.state}`) }} disabled={busy} onPress={() => setOpenId(one.id)} />
                        ))}
                    </Group>
                </Section>
            ) : (
                <Hint icon="file-text">{t("req.reading")}</Hint>
            )}
            <Facts items={[{ label: t("req.agreed"), value: formatUgx(chosen?.price_ugx ?? 0) }]} />
            {chosen ? <Small>{getsWords(chosen, request.kind)}</Small> : null}
            <Hint icon="receipt">{t(surveyor ? "req.payFirm" : "req.payAdvocate")}</Hint>
            {guest ? (
                <Sheet title={guest.name} lead={t(`guest.${guest.kind}`)} onClose={() => setOpenId(null)}>
                    <Group>
                        <Row acts icon="circle-check" label={t("guest.coming")} onPress={set(guest, "coming")} />
                        <Row acts icon="x" label={t("guest.not_coming")} onPress={set(guest, "not_coming")} />
                        <Row
                            danger
                            icon="trash"
                            label={t("req.guestRemove")}
                            onPress={() => {
                                setOpenId(null);
                                act(() => removeGuest(guest.id));
                            }}
                        />
                    </Group>
                </Sheet>
            ) : null}
        </Screen>
    );
}

function AddGuest({ onBack, onAdd }: { onBack(): void; onAdd(kind: Guest["kind"], name: string): Promise<void> }) {
    const [kind, setKind] = useState<Guest["kind"]>("neighbour");
    const [name, setName] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    const add = () => (name.trim() ? void run(() => onAdd(kind, name)) : setWrong(t("req.guestNeeded")));
    return (
        <Screen back large onBack={onBack} title={t("req.guests")} lead={t("req.guestsLead")} error={error} footer={<Button label={t("common.save")} busy={busy} onPress={add} />}>
            <Section title={t("req.guestKind")}>
                <Choices value={kind} onChange={(next) => setKind(next)} options={(["neighbour", "lc1", "other"] as const).map((value) => ({ value, label: t(`guest.${value}`) }))} />
            </Section>
            <TextField label={t("req.guestName")} placeholder={t("example.name")} value={name} onChangeText={(text) => (setName(text), setWrong(null))} error={wrong} maxLength={80} autoComplete="off" />
        </Screen>
    );
}

function Done({ request, reload }: PartProps) {
    const { busy, error, run } = useAction();
    const chosen = request.offers.find((offer) => offer.status === "chosen");
    const { plan } = request;
    const rate = request.rated ? null : <Button kind={plan && !request.on_listing && request.side === "owner" ? "secondary" : "primary"} label={t("req.rate")} onPress={() => router.push({ pathname: "/request/rate", params: { request: request.id, name: chosen?.name ?? "", kind: request.kind } })} />;
    if (!plan) {
        const problem = request.outcome === "problem";
        return (
            <Screen back title={t("req.advocate")} onRefresh={reload} footer={rate}>
                <Notice tone={problem ? "stop" : "done"} title={t(problem ? "req.problem" : "req.noProblem")}>
                    {[problem && t("req.problemBody"), t("req.advocateSays", { name: chosen?.name ?? "", date: request.done_at ? formatDate(request.done_at) : "" })].filter(Boolean).join(" ")}
                </Notice>
                {request.outcome_note ? <Body>{request.outcome_note}</Body> : null}
                <Hint icon="scale">{t("app.notGuarantee")}</Hint>
                {request.rated ? <Hint icon="star">{t("rate.done")}</Hint> : null}
            </Screen>
        );
    }
    const open = () => void run(async () => Linking.openURL(await signedUrl("helper-files", plan.plan_path)));
    const put = async () => {
        if (await confirm(t("req.toListingNote"), t("req.toListing"))) {
            void run(async () => {
                await putSurveyOnListing(request.id);
                await reload();
            });
        }
    };
    const listing = request.side === "owner" && !request.on_listing ? <Button label={t("req.toListing")} busy={busy} onPress={() => void put()} /> : null;
    return (
        <Screen back title={t("req.plan")} error={error} onRefresh={reload} footer={rate && listing ? <Pair>{rate}{listing}</Pair> : (rate ?? listing)}>
            <Heading>{t("req.planTitle", { size: formatNumber(plan.size_m2), corners: plan.corners })}</Heading>
            <SurveyPlan survey={plan} />
            <Group>
                <Row acts icon="file-text" label={t("req.openPlan")} disabled={busy} onPress={open} />
            </Group>
            {plan.corner_paths.length > 0 ? (
                <Section title={t("req.cornerPhotos")}>
                    <PhotoGrid>
                        {plan.corner_paths.map((path, index) => (
                            <StoredPhoto key={path} bucket="helper-files" path={path} label={t("visitTask.cornerNumber", { number: index + 1 })} width="100%" height={120} />
                        ))}
                    </PhotoGrid>
                </Section>
            ) : null}
            {request.on_listing ? <Hint icon="check">{t("req.onListing")}</Hint> : null}
            {request.rated ? <Hint icon="star">{t("rate.done")}</Hint> : null}
        </Screen>
    );
}
