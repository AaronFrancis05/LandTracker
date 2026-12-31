import { router } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";

import { KeptNote } from "@/components/KeptNote";
import { DocumentPhoto, LandPhoto } from "@/components/LandPhoto";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { ListingPhoto } from "@/components/market/ListingPhoto";
import { openListing, usePageWidth } from "@/components/market/ListingRow";
import { SendId } from "@/components/market/SendId";
import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { DraftNote } from "@/components/Sources";
import {
    BigSign, Body, Button, Card, Chips, Choices, EmptyState, ErrorState, Group, Heading, Hint, Icon, Notice, Pair, Progress, Row, Screen, Section, Small, StatusLine, TextField, Title, Toggle, type FieldRef, type Sign,
} from "@/components/ui";
import { PAGE_WIDTH } from "@/constants/theme";
import { sellerTerms } from "@/content/seller-terms";
import { localized, t, type TextKey } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { formatDate, formatNumber, formatUgxShort, parseAmount } from "@/lib/format";
import { checkName, newId } from "@/lib/landFile";
import {
    addOrganisation, changeListing, commissionRate, listingTodo, myEnquiries, myListing, myListingReports, myOrganisations, replyToReport, saveListing, submitListing,
} from "@/lib/market/api";
import type { Aerial } from "@/lib/market/outline";
import { MAX_PHOTOS, myAerial, publishedPhotos, publishPhoto, removeAerial, unpublishPhoto, type PublishedPhoto } from "@/lib/market/photos";
import { isRead } from "@/lib/market/read";
import { PURPOSES, type ListingReport, type MyListing, type Organisation, type Purpose } from "@/lib/market/types";
import { useApp, useStore } from "@/lib/session/AppProvider";
import type { LandDocument, LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";
import { useLoad } from "@/lib/useLoad";

const PAUSE_REASONS = ["problem", "checks_changed", "land_changed", "report", "seller_check", "search_differs"];
const PHOTO_HEIGHT = 206;

/** What the seller can open from the first page. */
type Part = "details" | "photos" | "aerial" | "id" | "checks" | "terms";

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
        if (!listing) return { listing, organisations, todo: [], photos: [], aerial: null, reports: [] };
        const [todo, photos, aerial, reports] = await Promise.all([listingTodo(listing.id), publishedPhotos(listing.id), myAerial(listing.id), myListingReports(listing.id)]);
        return { listing, organisations, todo, photos, aerial, reports };
    }, [fileId, syncNow]);
    const { data, failed, reload, retry } = useLoad(read);
    const { busy, error, run } = useAction();
    const [part, setPart] = useState<Part | null>(null);
    const back = () => setPart(null);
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
    const { listing, organisations, todo, photos, aerial, reports } = data;
    if (!listing || part === "details") {
        return (
            <DetailsForm
                file={land.file}
                listing={listing}
                organisations={organisations}
                onBack={listing ? back : undefined}
                onDone={async () => {
                    await reload();
                    back();
                }}
            />
        );
    }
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
                {part === "checks" ? <Missing todo={todo} fileId={fileId} onBack={back} /> : null}
                {part === "terms" ? <Terms error={error} busy={busy} onBack={back} onSend={send} /> : null}
            </>
        );
    }
    const told = <Reports reports={reports} {...parts} />;
    if (isDraft) return <Draft listing={listing} todo={todo} aerial={aerial} photos={photos} error={error} onOpen={setPart} reports={told} />;
    const withdraw = async () => {
        if (await confirm(t("sell.withdrawConfirm"), t("sell.withdraw"))) act(() => changeListing(listing.id, "withdraw"));
    };
    const takeDown = <Button kind="plain" label={t("sell.withdraw")} disabled={busy} onPress={() => void withdraw()} />;
    if (status === "in_review") return <Sent error={error} takeDown={takeDown} onEdit={() => setPart("details")} />;
    const published = status === "live" || status === "under_offer";
    const daysLeft = listing.expires_at ? (new Date(listing.expires_at).getTime() - new Date().getTime()) / 86_400_000 : 99;
    return (
        <Screen
            back
            ownTitle
            title={t("sell.title")}
            error={error}
            photo={<ListingPhoto of={{ photo: photos[0]?.storage_path ?? null, aerial }} width={PAGE_WIDTH} height={PHOTO_HEIGHT} />}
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
            {published ? <Published listing={listing} onEdit={() => setPart("details")} /> : null}
        </Screen>
    );
}

function Published({ listing, onEdit }: { listing: MyListing; onEdit(): void }) {
    const store = useStore();
    const { data } = useLoad(myEnquiries);
    const asked = data?.filter((one) => one.listing_id === listing.id && one.i_am === "seller") ?? [];
    const fresh = asked.filter((one) => !isRead(store, one)).length;
    const words = !data ? undefined : asked.length === 0 ? t("sell.asked", { count: 0 }) : `${t(asked.length === 1 ? "sell.askedOne" : "sell.asked", { count: asked.length })}${fresh > 0 ? `. ${t("sell.unread", { count: fresh })}` : ""}`;
    return (
        <Group>
            <Row icon="pencil" label={t("sell.edit")} detail={t("sell.changeWarning")} onPress={onEdit} />
            <Row icon="message" label={t("messages.title")} detail={words} onPress={() => router.navigate("/messages")} />
        </Group>
    );
}

interface DraftProps {
    listing: MyListing;
    todo: string[];
    aerial: Aerial | null;
    photos: PublishedPhoto[];
    error: string | boolean | null;
    reports: ReactNode;
    onOpen(part: Part): void;
}

/** What is ready and what is still needed before a person can review it. */
function Draft({ listing, todo, aerial, photos, error, reports, onOpen }: DraftProps) {
    const { status, status_reason: reason } = listing;
    const needsPhotos = todo.includes("photos");
    const needsId = todo.includes("identity");
    const checks = todo.filter((code) => code !== "photos" && code !== "identity").length;
    const ready = [true, !needsPhotos, !needsId, checks === 0].filter(Boolean).length;
    const total = 4;
    const canChangePhotos = status === "draft";
    const row = (part: Part, label: string, sign: Sign, text: string) => <Row key={part} label={label} status={{ sign, text }} onPress={() => onOpen(part)} />;
    const next: { part: Part; icon: "camera" | "id-card" | "list" | "send"; label: string } =
        needsPhotos && canChangePhotos
            ? { part: "photos", icon: "camera", label: t("sell.addPhotos") }
            : needsId
              ? { part: "id", icon: "id-card", label: t("sell.needId") }
              : checks > 0 || needsPhotos
                ? { part: "checks", icon: "list", label: t("sell.seeNeeded") }
                : { part: "terms", icon: "send", label: t("sell.submit") };
    return (
        <Screen
            back
            ownTitle
            title={t("sell.title")}
            error={error}
            photo={photos[0] || aerial ? <ListingPhoto of={{ photo: photos[0]?.storage_path ?? null, aerial }} width={PAGE_WIDTH} height={PHOTO_HEIGHT} /> : <LandPhoto fileId={listing.land_file_id} height={PHOTO_HEIGHT} />}
            footer={reason === "report" && next.part === "terms" ? undefined : <Button icon={next.icon} label={next.label} onPress={() => onOpen(next.part)} />}
        >
            <Title size="3xl" lead={`${listing.area_name} · ${formatUgxShort(listing.price_ugx)}`}>
                {t("sell.title")}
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
                {row("details", t("sell.details"), "done", t("sell.done"))}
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
        <Button kind="quiet" icon="pencil" label={t("sell.edit")} onPress={onEdit} />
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

interface Details {
    price: string;
    size: string;
    purpose: Purpose;
    area: string;
    description: string;
    seller: "me" | "company";
    company: string;
    number: string;
}

interface DetailsProps {
    file: LandFile;
    listing: MyListing | null;
    organisations: Organisation[];
    /** Back to the listing, when there is one. */
    onBack?(): void;
    onDone(): Promise<void>;
}

function DetailsForm({ file, listing, organisations, onBack, onDone }: DetailsProps) {
    const known = organisations.find((item) => item.id === listing?.organisation_id) ?? organisations[0];
    const { value: form, change, restored, clear, startAgain } = useDraft<Details>(
        `${file.id}:sell`,
        () => ({
            price: listing ? String(listing.price_ugx) : "",
            size: String(listing?.size_m2 ?? file.size_m2 ?? ""),
            purpose: listing?.purpose ?? "home",
            area: listing?.area_name ?? [file.village ?? file.parish, file.district].filter(Boolean).join(", "),
            description: listing?.description ?? "",
            seller: listing?.organisation_id ? "company" : "me",
            company: known?.name ?? "",
            number: known?.registration_no ?? "",
        }),
        listing ? JSON.stringify([listing.price_ugx, listing.size_m2, listing.purpose, listing.area_name, listing.description]) : "",
    );
    const { price, size, purpose, area, description, seller, company, number } = form;
    const priceField = useRef<FieldRef>(null);
    const sizeField = useRef<FieldRef>(null);
    const areaField = useRef<FieldRef>(null);
    const companyField = useRef<FieldRef>(null);
    const numberField = useRef<FieldRef>(null);
    const [wrong, setWrong] = useState<Partial<Record<"price" | "size" | "area" | "company" | "number", string>>>({});
    const { busy, error, run } = useAction();
    const set = (part: Partial<Details>) => {
        change((now) => ({ ...now, ...part }));
        // What was wrong is not said any more while it is being put right.
        setWrong((now) => Object.fromEntries(Object.entries(now).filter(([name]) => !(name in part))));
    };

    const save = () => {
        const amount = parseAmount(price);
        const metres = Number(size.replace(/[,\s]/g, ""));
        const problems = {
            ...(amount ? {} : { price: t("sell.priceWrong") }),
            ...(metres > 0 ? {} : { size: t("file.sizeWrong") }),
            ...(area.trim().length >= 2 ? {} : { area: t("sell.areaNeeded") }),
            ...(seller === "me" || company.trim() ? {} : { company: t("sell.companyNeeded") }),
            ...(seller === "me" || number.trim() ? {} : { number: t("sell.numberNeeded") }),
        };
        setWrong(problems);
        // The first field to put right comes into view.
        const first = problems.area ? areaField : problems.price ? priceField : problems.size ? sizeField : problems.company ? companyField : problems.number ? numberField : null;
        first?.current?.focus();
        if (!amount || first) return;
        void run(async () => {
            let organisationId: string | null = null;
            if (seller === "company") {
                const same = organisations.find((item) => item.name === company.trim() && item.registration_no === number.trim());
                organisationId = same?.id ?? newId();
                if (!same) await addOrganisation({ id: organisationId, name: company.trim(), registration_no: number.trim() });
            }
            await saveListing({ landFileId: file.id, price: amount, size: metres, purpose, areaName: area, description, organisationId });
            await clear();
            await onDone();
        });
    };
    return (
        <Screen back large onBack={onBack} title={t("sell.tell")} lead={t("sell.intro")} error={error} footer={<Button label={t("sell.saveDetails")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <TextField ref={areaField} icon="map-pin" label={t("sell.area")} placeholder={t("example.area")} help={t("sell.areaHelp")} value={area} onChangeText={(text) => set({ area: text })} error={wrong.area} maxLength={80} />
            <TextField ref={priceField} before="UGX" label={t("sell.price")} placeholder={t("example.price")} value={inNumbers(price)} onChangeText={(text) => set({ price: text })} error={wrong.price} keyboardType="number-pad" />
            <TextField ref={sizeField} after="m²" label={t("sell.size")} placeholder={t("example.minSize")} help={t("file.sizeHelp")} value={size} onChangeText={(text) => set({ size: text })} error={wrong.size} keyboardType="decimal-pad" />
            <Section title={t("listing.use")}>
                <Chips label={t("listing.use")} value={purpose} onChange={(next) => set({ purpose: next })} options={PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))} />
            </Section>
            <TextField label={t("sell.description")} placeholder={t("example.description")} help={t("sell.descriptionHelp")} optional multiline value={description} onChangeText={(text) => set({ description: text })} maxLength={900} />
            <Section title={t("sell.who")}>
                <Choices value={seller} onChange={(next) => set({ seller: next })} options={[{ value: "me", label: t("sell.me") }, { value: "company", label: t("sell.company") }]} />
            </Section>
            {seller === "company" ? (
                <>
                    <TextField ref={companyField} label={t("sell.companyName")} placeholder={t("example.certificate")} value={company} onChangeText={(text) => set({ company: text })} error={wrong.company} maxLength={120} />
                    <TextField ref={numberField} label={t("sell.companyNumber")} placeholder={t("example.certificate")} value={number} onChangeText={(text) => set({ number: text })} error={wrong.number} maxLength={60} autoCapitalize="characters" />
                    <Hint icon="file-text">{t("sell.companyHelp")}</Hint>
                </>
            ) : null}
        </Screen>
    );
}

/** Many zeros are easy to get wrong, so the commas are put in while it is typed. */
const inNumbers = (text: string) => {
    const amount = parseAmount(text);
    return amount ? formatNumber(amount) : text;
};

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

const SIMPLE_NEEDS: Partial<Record<string, TextKey>> = { type: "sell.needType", place: "sell.needPlace", photos: "sell.needPhotos", identity: "sell.needId" };

function Missing({ todo, fileId, onBack }: { todo: string[]; fileId: string; onBack(): void }) {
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
                                const edit = code === "type" || code === "place" ? () => router.push({ pathname: "/file/[id]/edit", params: { id: fileId } }) : undefined;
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
