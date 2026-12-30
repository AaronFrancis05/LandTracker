import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { KeptNote } from "@/components/KeptNote";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { Price } from "@/components/market/Price";
import { SendId } from "@/components/market/SendId";
import { openListing } from "@/components/market/ListingRow";
import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Card, Chips, Choices, ErrorState, Group, Heading, IconButton, Notice, Row, Screen, Section, Small, TextField, Toggle, type FieldRef } from "@/components/ui";
import { sellerTerms } from "@/content/seller-terms";
import { localized, t, type TextKey } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { isVisible } from "@/lib/content";
import { formatDate, formatUgx, parseAmount } from "@/lib/format";
import { checkName, newId } from "@/lib/landFile";
import {
    addOrganisation, changeListing, commissionRate, listingTodo, myListing, myListingReports, myOrganisations, replyToReport, saveListing, submitListing,
} from "@/lib/market/api";
import type { Aerial } from "@/lib/market/outline";
import { MAX_PHOTOS, myAerial, publishedPhotos, publishPhoto, removeAerial, unpublishPhoto, type PublishedPhoto } from "@/lib/market/photos";
import { PURPOSES, type ListingReport, type MyListing, type Organisation, type Purpose } from "@/lib/market/types";
import { documentUrl } from "@/lib/remote";
import { useApp } from "@/lib/session/AppProvider";
import type { LandDocument, LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";
import { useLandFile } from "@/lib/useLandFile";
import { useLoad } from "@/lib/useLoad";

const PAUSE_REASONS = ["problem", "checks_changed", "land_changed", "report", "seller_check", "search_differs"];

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
    const [editing, setEditing] = useState(false);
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
    if (!listing || editing) {
        return (
            <DetailsForm
                file={land.file}
                listing={listing}
                organisations={organisations}
                onBack={listing ? () => setEditing(false) : undefined}
                onDone={async () => {
                    await reload();
                    setEditing(false);
                }}
            />
        );
    }
    const isDraft = listing.status === "draft" || listing.status === "paused";
    return (
        <Screen back title={t("sell.title")} error={error}>
            <State listing={listing} busy={busy} act={act} />
            <Reports reports={reports} busy={busy} act={act} />
            <View className="gap-2 rounded-panel bg-surface p-4">
                <View className="flex-row items-start gap-3">
                    <View className="flex-1">
                        <Price large amount={listing.price_ugx} />
                    </View>
                    {listing.status === "sold" || listing.status === "removed" ? null : <IconButton icon="pencil-simple" label={t("sell.edit")} onPress={() => setEditing(true)} />}
                </View>
                <Body>{`${listing.area_name}. ${t(`purpose.${listing.purpose}`)}.`}</Body>
                {isDraft || listing.status === "sold" || listing.status === "removed" ? null : <Small>{t("sell.changeWarning")}</Small>}
            </View>
            {isDraft ? (
                <>
                    {listing.status === "draft" ? <Photos listing={listing} documents={land.documents} photos={photos} busy={busy} act={act} /> : null}
                    {listing.status === "draft" ? <FromAbove listing={listing} aerial={aerial} busy={busy} act={act} /> : null}
                    <SellerId needed={todo.includes("identity")} busy={busy} act={act} />
                    <Missing todo={todo} fileId={fileId} />
                    {listing.status_reason === "report" ? null : <Terms listing={listing} ready={todo.length === 0} busy={busy} act={act} />}
                </>
            ) : null}
        </Screen>
    );
}

interface PartProps {
    busy: boolean;
    act(work: () => Promise<unknown>): void;
}

function State({ listing, busy, act }: PartProps & { listing: MyListing }) {
    const { status, status_reason: reason, expires_at: expiresAt } = listing;
    const withdraw = async () => {
        if (await confirm(t("sell.withdrawConfirm"), t("sell.withdraw"))) act(() => changeListing(listing.id, "withdraw"));
    };
    const daysLeft = expiresAt ? (new Date(expiresAt).getTime() - new Date().getTime()) / 86_400_000 : 99;
    const published = status === "live" || status === "under_offer";
    return (
        <>
            <Heading>{t(`listingStatus.${status}`)}</Heading>
            {status === "in_review" ? <Notice icon="clock">{t("sell.sent")}</Notice> : null}
            {status === "paused" && reason ? <Notice tone="problem">{PAUSE_REASONS.includes(reason) ? t(`pause.${reason}` as TextKey) : reason}</Notice> : null}
            {status === "draft" && reason ? <Notice tone="warning">{t("sell.returned", { reason })}</Notice> : null}
            {status === "removed" ? <Notice tone="problem">{t("sell.removedBody", { reason: reason ?? "" })}</Notice> : null}
            {published && expiresAt ? <Body muted>{t("sell.until", { date: formatDate(expiresAt) })}</Body> : null}
            {status === "live" && daysLeft < 14 ? <Button label={t("sell.renew")} busy={busy} onPress={() => act(() => changeListing(listing.id, "renew"))} /> : null}
            {published ? <Button kind="secondary" label={t("sell.view")} onPress={() => openListing(listing.id)} /> : null}
            {published || status === "in_review" ? <Button kind="danger" label={t("sell.withdraw")} disabled={busy} onPress={() => void withdraw()} /> : null}
        </>
    );
}

function Reports({ reports, busy, act }: PartProps & { reports: ListingReport[] }) {
    const [replies, setReplies] = useState<Record<string, string>>({});
    const open = reports.filter((report) => report.status === "open");
    if (open.length === 0) return null;
    return (
        <Section title={t("sell.reports")}>
            {open.map((report) => (
                <Card key={report.id}>
                    <Body strong>{t(`reportLand.${report.reason}`)}</Body>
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
        const first = problems.price ? priceField : problems.size ? sizeField : problems.area ? areaField : problems.company ? companyField : problems.number ? numberField : null;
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
        <Screen back onBack={onBack} title={t("sell.title")} error={error} footer={<Button label={t("sell.saveDetails")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <Body>{t("sell.intro")}</Body>
            <TextField ref={priceField} label={t("sell.price")} placeholder={t("example.price")} help={inWords(price)} value={price} onChangeText={(text) => set({ price: text })} error={wrong.price} keyboardType="number-pad" />
            <TextField ref={sizeField} label={t("sell.size")} placeholder={t("example.minSize")} help={t("file.sizeHelp")} value={size} onChangeText={(text) => set({ size: text })} error={wrong.size} keyboardType="decimal-pad" />
            <TextField ref={areaField} label={t("sell.area")} placeholder={t("example.area")} help={t("sell.areaHelp")} value={area} onChangeText={(text) => set({ area: text })} error={wrong.area} maxLength={80} />
            <Section title={t("find.purpose")}>
                <Chips label={t("find.purpose")} value={purpose} onChange={(next) => set({ purpose: next })} options={PURPOSES.map((value) => ({ value, label: t(`purpose.${value}`) }))} />
            </Section>
            <Section title={t("sell.who")}>
                <Choices value={seller} onChange={(next) => set({ seller: next })} options={[{ value: "me", label: t("sell.me") }, { value: "company", label: t("sell.company") }]} />
                {seller === "company" ? (
                    <>
                        <TextField ref={companyField} label={t("sell.companyName")} placeholder={t("example.certificate")} value={company} onChangeText={(text) => set({ company: text })} error={wrong.company} maxLength={120} />
                        <TextField ref={numberField} label={t("sell.companyNumber")} placeholder={t("example.certificate")} value={number} onChangeText={(text) => set({ number: text })} error={wrong.number} maxLength={60} autoCapitalize="characters" />
                        <Notice>{t("sell.companyHelp")}</Notice>
                    </>
                ) : null}
            </Section>
            <TextField label={t("sell.description")} placeholder={t("example.description")} help={t("sell.descriptionHelp")} optional multiline value={description} onChangeText={(text) => set({ description: text })} maxLength={900} />
        </Screen>
    );
}

/** Many zeros are easy to get wrong, so the amount is written out with commas while it is typed. */
const inWords = (text: string) => {
    const amount = parseAmount(text);
    return amount ? formatUgx(amount) : undefined;
};

function Photos({ listing, documents, photos, busy, act }: PartProps & { listing: MyListing; documents: LandDocument[]; photos: PublishedPhoto[] }) {
    const usable = documents.filter((document) => document.kind === "site_photo" && document.captured_in_app);
    return (
        <Section title={t("sell.photos")} help={t("sell.photosHelp")}>
            {usable.map((document) => {
                const shown = photos.find((photo) => photo.document_id === document.id);
                return (
                    <Group key={document.id}>
                        <SitePhoto document={document} />
                        {shown ? (
                            <Row acts icon="check-circle" label={t("sell.photosShown")} detail={t("sell.photosRemove")} disabled={busy} onPress={() => act(() => unpublishPhoto(shown))} />
                        ) : (
                            <Row acts icon="eye" label={t("sell.photosAdd")} disabled={busy || photos.length >= MAX_PHOTOS} onPress={() => act(() => publishPhoto(listing.id, document))} />
                        )}
                    </Group>
                );
            })}
            <Button
                kind="secondary"
                icon="camera"
                label={t("sell.photosTake")}
                onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: listing.land_file_id, checkId: "site_visit" } })}
            />
        </Section>
    );
}

/** Extra. It never replaces the photos taken at the land. */
function FromAbove({ listing, aerial, busy, act }: PartProps & { listing: MyListing; aerial: Aerial | null }) {
    const width = Math.min(useWindowDimensions().width, 640) - 32;
    const mark = () => router.push({ pathname: "/file/[id]/aerial", params: { id: listing.land_file_id } });
    const remove = async () => {
        if (await confirm(t("sell.aerialConfirm"), t("sell.aerialRemove"))) act(() => removeAerial(listing.id));
    };
    return (
        <Section title={t("sell.aerial")} help={t("sell.aerialHelp")}>
            {aerial ? (
                <Group>
                    <AerialPhoto aerial={aerial} width={width} height={Math.min(width * 1.2, 520)} words={{ place: listing.area_name, price: listing.price_ugx }} />
                    <Row icon="pencil-simple" label={t("sell.aerialMove")} disabled={busy} onPress={mark} />
                    <Row danger icon="trash" label={t("sell.aerialRemove")} disabled={busy} onPress={() => void remove()} />
                </Group>
            ) : (
                <Button kind="secondary" icon="image" label={t("sell.aerialAdd")} disabled={busy} onPress={mark} />
            )}
        </Section>
    );
}

function SitePhoto({ document }: { document: LandDocument }) {
    const { data: url } = useLoad(useCallback(async () => document.local_uri ?? (await documentUrl(document.storage_path)), [document]));
    return (
        <View className="bg-soft">
            <Image source={url ? { uri: url } : undefined} style={{ width: "100%", height: 220 }} contentFit="cover" accessibilityLabel={t("sell.photos")} />
        </View>
    );
}

function SellerId({ needed, busy, act }: PartProps & { needed: boolean }) {
    return (
        <Section title={t("sell.id")} help={t("sell.idHelp")}>
            {needed ? (
                <SendId disabled={busy} act={act} />
            ) : (
                <Group>
                    <Row icon="identification-card" label={t("sell.idSent")} detail={t("nationalId.see")} onPress={() => router.push("/profile/id")} />
                </Group>
            )}
        </Section>
    );
}

const SIMPLE_NEEDS: Partial<Record<string, TextKey>> = { type: "sell.needType", place: "sell.needPlace", photos: "sell.needPhotos", identity: "sell.needId" };

function Missing({ todo, fileId }: { todo: string[]; fileId: string }) {
    if (todo.length === 0) return <Notice icon="check-circle">{t("sell.missingNone")}</Notice>;
    return (
        <Section title={`${t("sell.missing")} (${todo.length})`}>
            <Group>
                {todo.map((code) => {
                    const [kind, checkId] = code.split(":");
                    const simple = SIMPLE_NEEDS[code];
                    if (!checkId) {
                        const edit = code === "type" || code === "place" ? () => router.push({ pathname: "/file/[id]/edit", params: { id: fileId } }) : undefined;
                        return <Row key={code} icon="circle" label={simple ? t(simple) : code} onPress={edit} />;
                    }
                    return (
                        <Row
                            key={code}
                            icon={kind === "problem" ? "warning" : "circle"}
                            label={t(kind === "problem" ? "sell.needProblem" : "sell.needProof", { check: checkName(checkId) })}
                            onPress={() => router.push({ pathname: "/file/[id]/check/[checkId]", params: { id: fileId, checkId } })}
                        />
                    );
                })}
            </Group>
        </Section>
    );
}

function Terms({ listing, ready, busy, act }: PartProps & { listing: MyListing; ready: boolean }) {
    const { features } = useApp();
    const [agreed, setAgreed] = useState(false);
    const [rate, setRate] = useState<number | null>(null);
    useLoad(
        useCallback(async () => {
            if (features.commission_enabled) setRate(await commissionRate());
        }, [features.commission_enabled]),
    );
    if (!isVisible(sellerTerms)) return <Notice icon="clock">{t("sell.termsHidden")}</Notice>;
    return (
        <Section title={t("sell.terms")}>
            {sellerTerms.reviewedBy ? null : <Notice tone="warning">{t("consent.draft")}</Notice>}
            <Card>
                {localized(sellerTerms).map((point) => (
                    <Body key={point}>{point}</Body>
                ))}
                {features.commission_enabled && rate === null ? (
                    <Loading shape="line" />
                ) : (
                    <Body strong>{rate === null ? t("sell.commissionOff") : t("sell.commissionOn", { rate: rate * 100 })}</Body>
                )}
                {sellerTerms.reviewedBy ? <Small>{t("learn.reviewed", { name: sellerTerms.reviewedBy, date: formatDate(sellerTerms.reviewedOn ?? "") })}</Small> : null}
            </Card>
            <Group>
                <Toggle label={t("sell.agree")} value={agreed} onChange={setAgreed} />
            </Group>
            <Button
                label={t("sell.submit")}
                busy={busy}
                disabled={!ready || !agreed || (features.commission_enabled && rate === null)}
                onPress={() => act(() => submitListing(listing.id, sellerTerms.version))}
            />
        </Section>
    );
}
