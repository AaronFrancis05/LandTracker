import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { openInMaps } from "@/components/LandForm";
import { Initials } from "@/components/Avatar";
import { AerialPhoto } from "@/components/market/AerialPhoto";
import { ListingPhoto } from "@/components/market/ListingPhoto";
import { usePageWidth } from "@/components/market/ListingRow";
import { agreeWords } from "@/components/market/SellSteps";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Loading, LoadingPhoto } from "@/components/Skeleton";
import { Body, Button, Card, ErrorState, Facts, Group, Heading, Notice, Pair, Row, Screen, Section, Small, StatusLabel, StatusLine, TextField, Title, type FieldRef } from "@/components/ui";
import { PAGE_WIDTH } from "@/constants/theme";
import { t, type TextKey } from "@/i18n";
import { displayStatus } from "@/lib/checks";
import { confirm } from "@/lib/confirm";
import { formatDate, formatNumber } from "@/lib/format";
import { checkName, describeLand, numbersText, placeText } from "@/lib/landFile";
import { decideListing, decideReport, openIdPhoto, recordPlatformSearch, recordSellerCheck, reviewListing, signedUrl } from "@/lib/market/api";
import type { ListingReport, Review } from "@/lib/market/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

interface PartProps {
    review: Review;
    busy: boolean;
    act(work: () => Promise<unknown>): void;
}

const MISSING: Partial<Record<string, TextKey>> = {
    type: "sell.needType", place: "sell.needPlace", photos: "sell.needPhotos", identity: "sell.needId", person_said_no: "sell.agreeNo", person_not_answered: "missing.person_not_answered", duplicate: "missing.duplicate",
    identity_not_seen: "missing.identity_not_seen", organisation: "missing.organisation", platform_search: "missing.platform_search",
    open_report: "missing.open_report", agreement: "missing.agreement",
};
const missingText = (code: string) => {
    const [kind, checkId] = code.split(":");
    if (checkId) return t(kind === "problem" ? "review.needProblem" : "review.needProof", { check: checkName(checkId) });
    const key = MISSING[code];
    return key ? t(key) : code;
};
const PHOTO_HEIGHT = 206;
const openPaper = async (path: string) => Linking.openURL(await signedUrl("land-documents", path));

export default function ReviewScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: review, failed, reload, retry } = useLoad(useCallback(() => reviewListing(id), [id]));
    const { busy, error, run } = useAction();
    const width = usePageWidth();
    if (!review) {
        return failed ? (
            <Screen back title={t("review.title")}>
                <ErrorState offline onRetry={retry} />
            </Screen>
        ) : (
            <Screen back photo={<LoadingPhoto height={PHOTO_HEIGHT} />}>
                <Loading shape="page" />
            </Screen>
        );
    }
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await work();
            await reload();
        });
    const parts = { review, busy, act };
    const { file } = review;
    const { latitude, longitude } = file;
    return (
        <Screen back ownTitle title={review.area_name} error={error} photo={<ListingPhoto of={{ photo: review.photos[0] ?? null, aerial: review.aerial }} width={PAGE_WIDTH} height={PHOTO_HEIGHT} />}>
            <View className="gap-1.5">
                <Title size="3xl" lead={placeText(file) || t("file.noLocation")}>
                    {review.area_name}
                </Title>
                <StatusLine sign={review.status === "live" ? "done" : "attention"}>{t(`listingStatus.${review.status}`)}</StatusLine>
            </View>
            {review.reports.filter((report) => report.status === "open").map((report) => (
                <Report key={report.id} report={report} {...parts} />
            ))}
            <Facts
                items={[
                    { label: t("review.sold"), value: describeLand(file) },
                    { label: t("listing.sizeLabel"), value: t("listing.size", { size: formatNumber(review.size_m2) }) },
                    { label: t("listing.use"), value: t(`purpose.${review.purpose}`) },
                    { label: t("review.numbers"), value: numbersText(file) || t("listing.noNumbers") },
                    { label: t("review.measured"), value: t(review.survey ? "listing.measuredBy" : review.measured === "plan" ? "listing.planSaid" : "listing.notMeasured") },
                    ...(review.lives_there ? [{ label: t("review.lives"), value: t(`lives.${review.lives_there}`) }] : []),
                ]}
            />
            {latitude !== null && longitude !== null ? <Button kind="secondary" icon="map-pin" label={t("file.locationOpen")} onPress={() => void openInMaps(latitude, longitude)} /> : null}
            {review.description ? <Body>{review.description}</Body> : null}
            {review.people.length > 0 ? (
                <Section title={t("review.people")}>
                    <Group>
                        {review.people.map((person, index) => (
                            <Row key={index} leading={<Initials name={person.name} size={42} />} label={person.name} detail={t(`relation.${person.relation}` as TextKey)} />
                        ))}
                    </Group>
                </Section>
            ) : null}
            {review.must_agree?.length ? (
                <Section title={t("review.mustAgree")}>
                    <Group>
                        {review.must_agree.map((person) => (
                            <Row
                                key={person.id}
                                leading={<Initials name={person.name} size={42} />}
                                label={person.name}
                                detail={person.removed ? t("review.takenOff") : undefined}
                                status={{ sign: person.answer === "yes" ? "done" : person.answer === "no" ? "stop" : "attention", text: agreeWords(person) }}
                            />
                        ))}
                    </Group>
                </Section>
            ) : null}
            <Section title={t("review.photos")}>
                {review.aerial ? (
                    <>
                        <View className="overflow-hidden rounded-photo">
                            <AerialPhoto dim={false} aerial={review.aerial} width={width} height={(width * review.aerial.height) / review.aerial.width} />
                        </View>
                        <Notice title={t("review.aerialTitle")}>{t("review.aerial")}</Notice>
                    </>
                ) : null}
                <ScrollView horizontal contentContainerClassName="gap-3">
                    {review.photos.map((path, index) => (
                        <View key={path} className="overflow-hidden rounded-photo">
                            <StoredPhoto path={path} label={t("listing.photo", { number: index + 1 })} width={280} height={200} />
                        </View>
                    ))}
                </ScrollView>
                {review.documents.filter((document) => document.captured_in_app && document.check_id === "site_visit").map((document) => (
                    <Small key={document.id}>
                        {document.metres_from_pin === null ? t("review.noPlace") : t("review.metres", { metres: formatNumber(document.metres_from_pin) })}
                    </Small>
                ))}
            </Section>
            <Checks {...parts} />
            <SellerPapers {...parts} />
            <OwnSearch {...parts} />
            {review.status === "in_review" ? <Decision {...parts} /> : null}
        </Screen>
    );
}

function Checks({ review, act }: PartProps) {
    return (
        <Section title={t("review.checks")}>
            <Group>
                {review.checks.map((check) => {
                    const papers = review.documents.filter((document) => document.check_id === check.check_id);
                    return (
                        <View key={check.check_id} className="py-2">
                            <View className="gap-1.5 px-4 py-1.5">
                                <Body strong>{checkName(check.check_id)}</Body>
                                <StatusLabel status={displayStatus({ checkId: check.check_id, status: check.status, reason: check.reason }, papers.length > 0)} />
                                {check.reason ? <Body>{check.reason}</Body> : null}
                                {check.note ? <Body>{check.note}</Body> : null}
                                {check.checked_by_name ? <Small>{`${t("report.checkedBy", { name: check.checked_by_name })} ${check.checked_on ? t("report.checkedOn", { date: formatDate(check.checked_on) }) : ""}`}</Small> : null}
                            </View>
                            {papers.map((paper, index) => (
                                <Row key={paper.id} icon="file-text" label={t("review.openPaper", { number: index + 1 })} onPress={() => act(() => openPaper(paper.path))} />
                            ))}
                        </View>
                    );
                })}
            </Group>
        </Section>
    );
}

function SellerPapers({ review, busy, act }: PartProps) {
    const types = ["identity", ...(review.organisation ? ["registration", "contact_authority", "owns_or_authorised"] : [])];
    return (
        <Section title={t("review.id")}>
            {review.organisation ? <Body>{`${review.organisation.name}, ${review.organisation.registration_no}`}</Body> : null}
            {review.id_files.length === 0 ? <Notice title={t("review.idNone")} /> : null}
            {review.id_files.map((path) => (
                <Button key={path} kind="secondary" icon="external-link" label={t("review.idOpen")} onPress={() => act(async () => Linking.openURL(await openIdPhoto(path)))} />
            ))}
            {types.map((type) => {
                const last = review.seller_checks.filter((check) => check.check_type === type).at(-1);
                return (
                    <Card key={type}>
                        <Body strong>{t(`review.${type}` as TextKey)}</Body>
                        {last ? <StatusLine sign={last.result === "ok" ? "done" : "stop"}>{t(last.result === "ok" ? "review.seen" : "review.seenProblem", { date: formatDate(last.seen_on) })}</StatusLine> : null}
                        <Pair>
                            <Button small kind="plain" label={t("review.notOk")} disabled={busy} onPress={() => act(() => recordSellerCheck(review.id, type, false))} />
                            <Button small kind="secondary" label={t("review.ok")} disabled={busy} onPress={() => act(() => recordSellerCheck(review.id, type, true))} />
                        </Pair>
                    </Card>
                );
            })}
        </Section>
    );
}

function OwnSearch({ review, busy, act }: PartProps) {
    const [date, setDate] = useState<string | null>(null);
    const [note, setNote] = useState("");
    const save = (matches: boolean) => date && act(() => recordPlatformSearch(review.id, date, matches, note));
    return (
        <Section title={t("review.search")} help={t("review.searchHelp")}>
            {review.searches.map((search, index) => (
                <Small key={index}>{`${t("check.letterDate", { date: formatDate(search.issued_on) })}. ${t(search.matches ? "review.matches" : "review.differs")}. ${search.note ?? ""}`}</Small>
            ))}
            <Card>
                <DateField label={t("review.searchDate")} value={date} onChange={setDate} />
                <TextField label={t("review.note")} placeholder={t("example.checkNote")} optional value={note} onChangeText={setNote} maxLength={500} />
                <Pair>
                    <Button small kind="plain" label={t("review.differs")} disabled={busy || !date} onPress={() => save(false)} />
                    <Button small kind="secondary" label={t("review.matches")} disabled={busy || !date} onPress={() => save(true)} />
                </Pair>
            </Card>
        </Section>
    );
}

function Decision({ review, busy, act }: PartProps) {
    const [reason, setReason] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const field = useRef<FieldRef>(null);
    const approve = async () => {
        if (await confirm(t("review.approveConfirm"), t("review.approve"))) act(() => decideListing(review.id, true, ""));
    };
    const reject = () => {
        if (!reason.trim()) {
            setWrong(t("review.reasonNeeded"));
            field.current?.focus();
            return;
        }
        setWrong(null);
        act(() => decideListing(review.id, false, reason));
    };
    return (
        <Section title={t("review.decide")}>
            {review.missing.length > 0 ? (
                <Notice title={t("review.stillMissing")}>{`${review.missing.map(missingText).join(". ")}.`}</Notice>
            ) : (
                <Button label={t("review.approve")} busy={busy} onPress={() => void approve()} />
            )}
            <TextField ref={field} label={t("review.reason")} placeholder={t("example.sendBack")} multiline value={reason} onChangeText={(text) => (setReason(text), setWrong(null))} error={wrong} maxLength={500} />
            <Button kind="secondary" label={t("review.reject")} disabled={busy} onPress={reject} />
        </Section>
    );
}

function Report({ report, busy, act }: PartProps & { report: ListingReport }) {
    const [message, setMessage] = useState("");
    const uphold = async () => {
        if (await confirm(t("review.upholdConfirm"), t("review.uphold"))) act(() => decideReport(report.id, true, message));
    };
    const said = (title: string, text: string) => (
        <View className="gap-1.5 rounded-photo bg-notice px-4 py-3.5">
            <Text className="text-sm font-semibold text-muted-foreground">{title}</Text>
            <Body>{text}</Body>
        </View>
    );
    return (
        <View className="gap-3.5">
            <Heading>{t(`reportLand.${report.reason}`)}</Heading>
            {said(t("review.reportOn", { date: formatDate(report.created_at) }), report.detail || t("review.noDetail"))}
            {report.seller_reply ? said(t("review.sellerReply"), report.seller_reply) : null}
            <TextField label={t("review.reason")} placeholder={t("example.uphold")} optional value={message} onChangeText={setMessage} maxLength={500} />
            <Pair>
                <Button small kind="plain" label={t("review.uphold")} disabled={busy} onPress={() => void uphold()} />
                <Button small label={t("review.dismiss")} disabled={busy} onPress={() => act(() => decideReport(report.id, false, ""))} />
            </Pair>
        </View>
    );
}
