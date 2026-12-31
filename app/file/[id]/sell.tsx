import { router } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";

import { DocumentPhoto, LandPhoto } from "@/components/LandPhoto";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { ListingPhoto } from "@/components/market/ListingPhoto";
import { ShareListing } from "@/components/market/ListingParts";
import { openListing, usePageWidth } from "@/components/market/ListingRow";
import { SELL_STEPS, SellSteps, type SellStep } from "@/components/market/SellSteps";
import { SendId } from "@/components/market/SendId";
import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { DraftNote } from "@/components/Sources";
import {
    BigSign, Body, Button, Card, EmptyState, ErrorState, Group, Heading, Hint, Icon, Notice, Pair, Progress, Row, Screen, Section, Small, StatusLine, TextField, Title, Toggle, type Sign,
} from "@/components/ui";
import { PAGE_WIDTH } from "@/constants/theme";
import { sellerTerms } from "@/content/seller-terms";
import { localized, t, type TextKey } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { formatDate, formatNumber, formatUgxShort } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { changeListing, commissionRate, listingTodo, myEnquiries, myListing, myListingReports, myOrganisations, replyToReport, submitListing } from "@/lib/market/api";
import type { Aerial } from "@/lib/market/outline";
import { MAX_PHOTOS, myAerial, publishedPhotos, publishPhoto, removeAerial, unpublishPhoto, type PublishedPhoto } from "@/lib/market/photos";
import { isRead } from "@/lib/market/read";
import { listingNumbers, listingPeople } from "@/lib/market/selling";
import type { ListingReport, MustAgree, MyListing } from "@/lib/market/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import type { LandDocument } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";
import { useLoad } from "@/lib/useLoad";

const PAUSE_REASONS = ["problem", "checks_changed", "land_changed", "report", "seller_check", "search_differs", "person_said_no"];
const PHOTO_HEIGHT = 206;

/** What the seller can open from the first page. */
type Part = "photos" | "aerial" | "id" | "checks" | "terms";

interface PartProps {
    busy: boolean;
    act(work: () => Promise<unknown>): void;
}

export default function Sell() {
    const land = useLandFile();
    const { syncNow } = useApp();
    const fileId = land?.file.id ?? "";
    const read = useCallback(async () => {
        // The database checks what is online, so this phone's work goes first.
        if ((await syncNow()) === "offline") throw new Error("offline");
        const [listing, organisations] = await Promise.all([myListing(fileId), myOrganisations()]);
        if (!listing) return { listing, organisations, todo: [], photos: [], aerial: null, reports: [], people: [] };
        const [todo, photos, aerial, reports, people] = await Promise.all([listingTodo(listing.id), publishedPhotos(listing.id), myAerial(listing.id), myListingReports(listing.id), listingPeople(listing.id)]);
        return { listing, organisations, todo, photos, aerial, reports, people };
    }, [fileId, syncNow]);
    const { data, failed, reload, retry } = useLoad(read);
    const { busy, error, run } = useAction();
    const [part, setPart] = useState<Part | null>(null);
    const [step, setStep] = useState<SellStep | null>(null);
    // The steps come one after another the first time. Later each one is opened by itself.
    const [walking, setWalking] = useState(false);
    const back = () => setPart(null);
    const change = (next: SellStep) => {
        setWalking(false);
        setStep(next);
    };
    if (!land) return <NoLandFile />;
    if (!data) {
        return (
            <Screen back title={t("sell.title")}>
                {failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
            </Screen>
        );
    }
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await work();
            await reload();
        });
    const { listing, organisations, todo, photos, aerial, reports, people } = data;
    const at = step ?? (listing ? null : 2);
    if (at) return <SellSteps file={land.file} listing={listing} organisations={organisations} people={people} at={at} walking={walking || !listing} onStep={(next) => (setWalking(walking || !listing), setStep(next))} onDone={() => setStep(null)} reload={reload} />;
    if (!listing) return null;
    const { status } = listing;
    const parts = { busy, act };
    const isDraft = status === "draft" || status === "paused";
    if (isDraft && part) {
        const send = () =>
            act(async () => {
                await submitListing(listing.id, sellerTerms.version);
                back();
            });
        return (
            <>
                {part === "photos" ? <Photos listing={listing} documents={land.documents} photos={photos} error={error} onBack={back} {...parts} /> : null}
                {part === "aerial" ? <FromAbove listing={listing} aerial={aerial} error={error} onBack={back} {...parts} /> : null}
                {part === "id" ? <SellerId needed={todo.includes("identity")} error={error} onBack={back} {...parts} /> : null}
                {part === "checks" ? <Missing todo={todo} fileId={fileId} onBack={back} onPeople={() => (back(), change(4))} /> : null}
                {part === "terms" ? <Terms error={error} busy={busy} onBack={back} onSend={send} /> : null}
            </>
        );
    }
    const told = <Reports reports={reports} {...parts} />;
    if (isDraft) return <Draft listing={listing} todo={todo} aerial={aerial} photos={photos} people={people} error={error} onOpen={setPart} onStep={walking ? setStep : change} walking={walking} reports={told} />;
    const withdraw = async () => {
        if (await confirm(t("sell.withdrawConfirm"), t("sell.withdraw"))) act(() => changeListing(listing.id, "withdraw"));
    };
    const takeDown = <Button kind="plain" label={t("sell.withdraw")} disabled={busy} onPress={() => void withdraw()} />;
    if (status === "in_review") return <Sent error={error} takeDown={takeDown} onEdit={() => change(2)} />;
    const published = status === "live" || status === "under_offer";
    const daysLeft = listing.expires_at ? (new Date(listing.expires_at).getTime() - new Date().getTime()) / 86_400_000 : 99;
    return (
        <Screen
            back
            ownTitle
            title={t("sell.title")}
            error={error}
            photo={<ListingPhoto of={{ photo: photos[0]?.storage_path ?? null, aerial }} width={PAGE_WIDTH} height={PHOTO_HEIGHT} />}
            action={published ? <ShareListing listing={listing} /> : undefined}
            footer={
                published ? (
                    <>
                        <Button label={t("sell.view")} onPress={() => openListing(listing.id)} />
                        {takeDown}
                    </>
                ) : undefined
            }
        >
            <View className="gap-1.5">
                <Title size="3xl" lead={published && listing.expires_at ? `${listing.area_name}. ${t("sell.until", { date: formatDate(listing.expires_at) })}.` : listing.area_name}>
                    {formatUgxShort(listing.price_ugx)}
                </Title>
                <StatusLine sign={status === "live" || status === "sold" ? "done" : status === "removed" ? "stop" : "attention"}>{t(`listingStatus.${status}`)}</StatusLine>
            </View>
            {status === "removed" ? (
                <Notice tone="stop" title={t("sell.removed")}>
                    {t("sell.removedBody", { reason: listing.status_reason ?? "" })}
                </Notice>
            ) : null}
            {status === "live" && daysLeft < 14 ? <Button kind="secondary" icon="refresh" label={t("sell.renew")} busy={busy} onPress={() => act(() => changeListing(listing.id, "renew"))} /> : null}
            {told}
            {published ? <Published listing={listing} onEdit={() => change(2)} /> : null}
        </Screen>
    );
}

function Published({ listing, onEdit }: { listing: MyListing; onEdit(): void }) {
    const store = useStore();
    const { features } = useApp();
    const { data } = useLoad(useCallback(async () => ({ numbers: await listingNumbers(listing.id), enquiries: await myEnquiries() }), [listing.id]));
    const asked = data?.enquiries.filter((one) => one.listing_id === listing.id && one.i_am === "seller") ?? [];
    const fresh = asked.filter((one) => !isRead(store, one)).length;
    const looked = data?.numbers?.looked;
    const words = (count: number, one: TextKey, many: TextKey) => t(count === 1 ? one : many, { count });
    return (
        <>
            <Group>
                <Row icon="eye" label={looked === undefined ? t("sell.lookedAt") : words(looked, "sell.lookedOne", "sell.looked")} detail={t("sell.lookedHelp")} />
                <Row icon="message" label={data ? words(asked.length, "sell.askedOne", "sell.asked") : t("messages.title")} status={fresh > 0 ? { sign: "attention", text: t("sell.unread", { count: fresh }) } : undefined} onPress={() => router.navigate("/messages")} />
            </Group>
            <Group>
                <Row icon="pencil" label={t("sell.edit")} detail={t("sell.changeWarning")} onPress={onEdit} />
                {features.helpers_enabled ? <Row icon="building" label={t("help.standIn")} detail={t("help.standInHelp")} onPress={() => router.push({ pathname: "/helpers/[kind]", params: { kind: "company", land: listing.land_file_id } })} /> : null}
            </Group>
        </>
    );
}

interface DraftProps {
    listing: MyListing;
    todo: string[];
    aerial: Aerial | null;
    photos: PublishedPhoto[];
    people: MustAgree[];
    error: string | boolean | null;
    reports: ReactNode;
    /** The last of the five steps. Later it is a page of its own. */
    walking: boolean;
    onOpen(part: Part): void;
    onStep(step: SellStep): void;
}

/** What is ready and what is still needed before a person can review it. */
function Draft({ listing, todo, aerial, photos, people, error, reports, walking, onOpen, onStep }: DraftProps) {
    const { status, status_reason: reason } = listing;
    const pageWidth = usePageWidth();
    const needsPhotos = todo.includes("photos");
    const needsId = todo.includes("identity");
    const checks = todo.filter((code) => !["photos", "identity", "person_said_no"].includes(code)).length;
    const silent = people.filter((one) => !one.answer).length;
    const no = people.filter((one) => one.answer === "no").length;
    const ready = [true, !needsPhotos, !needsId, checks === 0, silent + no === 0].filter(Boolean).length;
    const total = 5;
    const canChangePhotos = status === "draft";
    const size = t("listing.size", { size: formatNumber(listing.size_m2) });
    const row = (part: Part, label: string, sign: Sign, text: string) => <Row key={part} label={label} status={{ sign, text }} onPress={() => onOpen(part)} />;
    const next: { part: Part; icon: "camera" | "id-card" | "list" | "send"; label: string } =
        needsPhotos && canChangePhotos
            ? { part: "photos", icon: "camera", label: t("sell.addPhotos") }
            : needsId
              ? { part: "id", icon: "id-card", label: t("sell.needId") }
              : checks > 0 || needsPhotos
                ? { part: "checks", icon: "list", label: t("sell.seeNeeded") }
                : { part: "terms", icon: "send", label: t("sell.submit") };
    const picture = (width: number, height: number) =>
        photos[0] || aerial ? <ListingPhoto of={{ photo: photos[0]?.storage_path ?? null, aerial }} width={width} height={height} /> : <LandPhoto fileId={listing.land_file_id} height={height} />;
    return (
        <Screen
            back
            ownTitle={!walking}
            title={t(walking ? "sell.lookOver" : "sell.title")}
            onBack={walking ? () => onStep(4) : undefined}
            step={walking ? { at: SELL_STEPS, total: SELL_STEPS, back: false } : undefined}
            error={error}
            photo={walking ? undefined : picture(PAGE_WIDTH, PHOTO_HEIGHT)}
            footer={reason === "report" && next.part === "terms" ? undefined : <Button icon={next.icon} label={next.label} onPress={() => onOpen(next.part)} />}
        >
            {walking ? <View className="overflow-hidden rounded-photo">{picture(pageWidth, 160)}</View> : null}
            <Title size={walking ? "2xl" : "3xl"} lead={listing.area_name}>
                {formatUgxShort(listing.price_ugx)}
            </Title>
            {status === "paused" && reason ? (
                <Notice tone="stop" title={t("listingStatus.paused")}>
                    {PAUSE_REASONS.includes(reason) ? t(`pause.${reason}` as TextKey) : reason}
                </Notice>
            ) : null}
            {status === "draft" && reason ? <Notice title={t("sell.sentBack")}>{reason}</Notice> : null}
            {reports}
            <Progress label={t("sell.readyCount", { done: ready, total })} part={ready / total} />
            <Group>
                <Row label={t("sell.details")} status={{ sign: "done", text: t("sell.done") }} onPress={() => onStep(2)} />
                <Row label={t("listing.sizeLabel")} status={{ sign: listing.measured === "not_yet" || !listing.measured ? "attention" : "done", text: t(listing.survey_request_id ? "sell.sizeMeasured" : listing.measured === "plan" ? "sell.sizePlan" : "sell.sizeNot", { size }) }} onPress={() => onStep(3)} />
                <Row
                    label={t("sell.agreeRow")}
                    status={{ sign: no > 0 ? "stop" : silent > 0 ? "attention" : people.length > 0 ? "done" : "todo", text: no > 0 ? t("sell.agreeNo") : silent > 0 ? t(silent === 1 ? "sell.agreeSilentOne" : "sell.agreeSilent", { count: silent }) : t(people.length > 0 ? "sell.agreeAll" : "sell.agreeNobody") }}
                    onPress={() => onStep(4)}
                />
                {canChangePhotos ? row("photos", t("sell.photos"), needsPhotos ? "todo" : "done", needsPhotos ? t("status.todo") : t(photos.length === 1 ? "sell.photoOne" : "sell.photoCount", { count: photos.length })) : null}
                {row("id", t("sell.id"), needsId ? "todo" : "done", t(needsId ? "nationalId.rowNeeded" : "sell.idDone"))}
                {row("checks", t("sell.checks"), checks > 0 ? "attention" : "done", checks > 0 ? t("sell.needCount", { count: checks }) : t("sell.done"))}
                {canChangePhotos ? row("aerial", t("sell.aerial"), aerial ? "done" : "todo", t(aerial ? "sell.added" : "sell.notRequired")) : null}
            </Group>
            <Hint>{t("sell.notProof")}</Hint>
        </Screen>
    );
}

const STEPS = [
    { title: "sell.stepSent", body: "sell.stepSentBody" },
    { title: "sell.stepReview", body: "sell.stepReviewBody" },
    { title: "sell.stepSeen", body: "sell.stepSeenBody" },
    { title: "sell.stepVisit", body: "sell.stepVisitBody" },
] as const satisfies { title: TextKey; body: TextKey }[];

/** What happens after it is sent. The second step is where it stands. */
const Sent = ({ error, takeDown, onEdit }: { error: string | boolean | null; takeDown: ReactNode; onEdit(): void }) => (
    <Screen
        back
        error={error}
        footer={
            <>
                <Button label={t("sell.back")} onPress={() => router.dismissTo("/")} />
                {takeDown}
            </>
        }
    >
        <View className="items-center gap-7 pt-2">
            <BigSign icon="send" size={88} />
            <Title center lead={t("sell.sent")}>
                {t("sell.sentTitle")}
            </Title>
        </View>
        <View>
            {STEPS.map(({ title, body }, index) => (
                <View key={title} className="flex-row gap-4">
                    <View className="items-center">
                        <View className={`size-8 items-center justify-center rounded-full border-2 ${index === 0 ? "border-primary bg-primary" : index === 1 ? "border-primary bg-paper" : "border-control bg-paper"}`}>
                            {index === 0 ? <Icon name="check" color="onPrimary" size={18} line={2.6} /> : index === 1 ? <View className="size-3 rounded-full bg-primary" /> : null}
                        </View>
                        {index < STEPS.length - 1 ? <View className={`w-0.5 flex-1 ${index === 0 ? "bg-primary" : "bg-border"}`} /> : null}
                    </View>
                    <View className="flex-1 gap-0.5 pb-5 pt-1">
                        <Body strong>{t(title)}</Body>
                        <Small>{t(body)}</Small>
                    </View>
                </View>
            ))}
        </View>
        <Group>
            <Row icon="pencil" label={t("sell.edit")} detail={t("sell.changeWarning")} onPress={onEdit} />
        </Group>
    </Screen>
);

function Reports({ reports, busy, act }: PartProps & { reports: ListingReport[] }) {
    const [replies, setReplies] = useState<Record<string, string>>({});
    const open = reports.filter((report) => report.status === "open");
    if (open.length === 0) return null;
    return (
        <Section title={t("sell.reports")}>
            {open.map((report) => (
                <Card key={report.id}>
                    <Heading>{t(`reportLand.${report.reason}`)}</Heading>
                    {report.detail ? <Body>{report.detail}</Body> : null}
                    <TextField
                        label={t("sell.reply")}
                        placeholder={t("example.reply")}
                        multiline
                        maxLength={1000}
                        value={replies[report.id] ?? report.seller_reply ?? ""}
                        onChangeText={(text) => setReplies((all) => ({ ...all, [report.id]: text }))}
                    />
                    <Button kind="secondary" label={t("sell.replySend")} busy={busy} disabled={!replies[report.id]?.trim()} onPress={() => act(() => replyToReport(report.id, replies[report.id] ?? ""))} />
                </Card>
            ))}
        </Section>
    );
}

interface PagePartProps extends PartProps {
    error: string | boolean | null;
    onBack(): void;
}

function Photos({ listing, documents, photos, error, onBack, busy, act }: PagePartProps & { listing: MyListing; documents: LandDocument[]; photos: PublishedPhoto[] }) {
    const usable = documents.filter((document) => document.kind === "site_photo" && document.captured_in_app);
    const take = () => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: listing.land_file_id, checkId: "site_visit" } });
    return (
        <Screen back large onBack={onBack} title={t("sell.photos")} lead={t("sell.photosHelp")} error={error} footer={<Button kind={usable.length > 0 ? "secondary" : "primary"} icon="camera" label={t("sell.photosTake")} onPress={take} />}>
            {usable.length === 0 ? <EmptyState icon="camera" title={t("sell.noPhotos")} /> : null}
            {usable.map((document) => {
                const shown = photos.find((photo) => photo.document_id === document.id);
                return (
                    <View key={document.id} className="gap-3">
                        <View className="h-[196px] overflow-hidden rounded-[16px] bg-soft">
                            <DocumentPhoto document={document} label={t("sell.photos")} />
                        </View>
                        {shown ? (
                            <View className="flex-row items-center justify-between gap-3">
                                <View className="shrink">
                                    <StatusLine sign="done">{t("sell.photosShown")}</StatusLine>
                                </View>
                                <Button small kind="plain" label={t("sell.photosRemove")} disabled={busy} onPress={() => act(() => unpublishPhoto(shown))} />
                            </View>
                        ) : (
                            <Button small kind="secondary" icon="eye" label={t("sell.photosAdd")} disabled={busy || photos.length >= MAX_PHOTOS} onPress={() => act(() => publishPhoto(listing.id, document))} />
                        )}
                    </View>
                );
            })}
        </Screen>
    );
}

/** Extra. It never replaces the photos taken at the land. */
function FromAbove({ listing, aerial, error, onBack, busy, act }: PagePartProps & { listing: MyListing; aerial: Aerial | null }) {
    const width = usePageWidth();
    const mark = () => router.push({ pathname: "/file/[id]/aerial", params: { id: listing.land_file_id } });
    const remove = async () => {
        if (await confirm(t("sell.aerialConfirm"), t("sell.aerialRemove"))) act(() => removeAerial(listing.id));
    };
    return (
        <Screen back large onBack={onBack} title={t("sell.aerial")} lead={t("sell.aerialHelp")} error={error} footer={aerial ? undefined : <Button icon="image" label={t("sell.aerialAdd")} disabled={busy} onPress={mark} />}>
            {aerial ? (
                <>
                    <View className="overflow-hidden rounded-[16px]">
                        <AerialPhoto aerial={aerial} width={width} height={Math.min(width * 1.2, 420)} />
                    </View>
                    <Small>{t("listing.drawn")}</Small>
                    <Pair>
                        <Button small kind="secondary" label={t("sell.aerialMove")} disabled={busy} onPress={mark} />
                        <Button small kind="plain" label={t("sell.photosRemove")} disabled={busy} onPress={() => void remove()} />
                    </Pair>
                </>
            ) : null}
        </Screen>
    );
}

const SellerId = ({ needed, error, onBack, busy, act }: PagePartProps & { needed: boolean }) => (
    <Screen back large onBack={onBack} title={t("sell.id")} lead={t("sell.idHelp")} error={error}>
        {needed ? (
            <SendId disabled={busy} act={act} />
        ) : (
            <Group>
                <Row icon="id-card" label={t("sell.idSent")} status={{ sign: "done", text: t("sell.idOnly") }} onPress={() => router.push("/profile/id")} />
            </Group>
        )}
    </Screen>
);

const SIMPLE_NEEDS: Partial<Record<string, TextKey>> = { type: "sell.needType", place: "sell.needPlace", photos: "sell.needPhotos", identity: "sell.needId", person_said_no: "sell.agreeNo" };

function Missing({ todo, fileId, onBack, onPeople }: { todo: string[]; fileId: string; onBack(): void; onPeople(): void }) {
    return (
        <Screen back large onBack={onBack} title={t("sell.checks")} lead={t("sell.checksHelp")}>
            {todo.length === 0 ? <Notice tone="done" title={t("sell.missingNone")} /> : null}
            {todo.length > 0 ? (
                <Section title={`${t("sell.missing")} (${todo.length})`}>
                    <Group>
                        {todo.map((code) => {
                            const [kind, checkId] = code.split(":");
                            const simple = SIMPLE_NEEDS[code];
                            if (!checkId) {
                                const edit = code === "type" || code === "place" ? () => router.push({ pathname: "/file/[id]/edit", params: { id: fileId } }) : code === "person_said_no" ? onPeople : undefined;
                                return <Row key={code} label={simple ? t(simple) : code} status={{ sign: "todo", text: t("status.todo") }} onPress={edit} />;
                            }
                            const isProblem = kind === "problem";
                            return (
                                <Row
                                    key={code}
                                    label={checkName(checkId)}
                                    status={{ sign: isProblem ? "stop" : "attention", text: t(isProblem ? "sell.solve" : "sell.addProof") }}
                                    onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: fileId, checkId } })}
                                />
                            );
                        })}
                    </Group>
                </Section>
            ) : null}
        </Screen>
    );
}

function Terms({ error, busy, onBack, onSend }: { error: string | boolean | null; busy: boolean; onBack(): void; onSend(): void }) {
    const { features } = useApp();
    const [agreed, setAgreed] = useState(false);
    const [rate, setRate] = useState<number | null>(null);
    useLoad(
        useCallback(async () => {
            if (features.commission_enabled) setRate(await commissionRate());
        }, [features.commission_enabled]),
    );
    if (!isVisible(sellerTerms)) {
        return (
            <Screen back onBack={onBack} middle>
                <EmptyState icon="clock" title={t("sell.termsHidden")} />
            </Screen>
        );
    }
    const waits = features.commission_enabled && rate === null;
    return (
        <Screen back large onBack={onBack} title={t("sell.terms")} error={error} footer={<Button icon="send" label={t("sell.submit")} busy={busy} disabled={!agreed || waits} onPress={onSend} />}>
            <DraftNote item={sellerTerms} />
            <Card>
                {localized(sellerTerms).map((point) => (
                    <Body key={point}>{point}</Body>
                ))}
                {waits ? <Loading shape="line" /> : <Body strong>{rate === null ? t("sell.commissionOff") : t("sell.commissionOn", { rate: rate * 100 })}</Body>}
                {sellerTerms.reviewedBy ? <Small>{t("learn.reviewed", { name: sellerTerms.reviewedBy, date: formatDate(sellerTerms.reviewedOn ?? "") })}</Small> : null}
            </Card>
            <Group>
                <Toggle label={t("sell.agree")} value={agreed} onChange={setAgreed} />
            </Group>
        </Screen>
    );
}
