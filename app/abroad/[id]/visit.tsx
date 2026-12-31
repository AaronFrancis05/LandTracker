import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { abroadPage, type AbroadProps } from "@/components/helpers/AbroadPage";
import { PhotoGrid } from "@/components/helpers/PhotoGrid";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { TextLink } from "@/components/TextLink";
import { NotFound } from "@/components/NotFound";
import { Body, Button, EmptyState, Facts, Group, Hint, Notice, Row, Screen, Section, Small } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatNumber } from "@/lib/format";
import { cancelTask, newTaskLink } from "@/lib/helpers/api";
import { kampalaDate, kampalaDay, kampalaTime } from "@/lib/helpers/kampala";
import { NEAR_METRES, photoPlace, twoVisits } from "@/lib/helpers/rules";
import { isSent, type SentVisit, type Visit } from "@/lib/helpers/types";
import { needLink, shareWords } from "@/lib/share";
import { useAction } from "@/lib/useAction";

export default abroadPage(VisitPage);

function VisitPage(props: AbroadProps) {
    const { visit: visitId } = useLocalSearchParams<{ visit?: string }>();
    const visit = props.data.visits.find((one) => one.id === visitId);
    if (!visit) return <NotFound />;
    return isSent(visit) ? <Report visit={visit} {...props} /> : <Waiting visit={visit} {...props} />;
}

const firstName = (visit: Visit) => (visit.helper_kind === "person" ? (visit.helper_name.split(/\s+/)[0] ?? visit.helper_name) : visit.helper_name);

function Waiting({ visit, reload }: AbroadProps & { visit: Visit }) {
    const { busy, error, run } = useAction();
    const name = firstName(visit);
    const again = () =>
        void run(async () => {
            needLink("visit", "x");
            await shareWords(t("visitAsk.message", { name, link: needLink("visit", await newTaskLink(visit.id)) }));
            await reload();
        });
    const other = async () => {
        if (await confirm(t("saw.otherConfirm"), t("saw.otherYes"))) again();
    };
    const cancel = async () => {
        if (await confirm(t("saw.cancelConfirm", { name }), t("saw.cancel"))) {
            void run(async () => {
                await cancelTask(visit.id);
                router.back();
            });
        }
    };
    return (
        <Screen back title={t("saw.title", { name })} error={error} onRefresh={reload}>
            <EmptyState icon="footprints" title={t("saw.waiting")} body={t("saw.waitingBody")} />
            <Facts
                items={[
                    { label: t("ask.when"), value: `${kampalaDay(visit.visit_at)}, ${kampalaTime(visit.visit_at)}` },
                    { label: t("saw.takenBy"), value: visit.taken ? (visit.taken_by ?? t("saw.taken")) : t(visit.opened_at ? "home.visitOpened" : "saw.nobody") },
                ]}
            />
            <Group>
                {visit.helper_kind === "person" ? <Row acts icon="send" label={t(visit.taken ? "saw.other" : "saw.again")} disabled={busy} onPress={visit.taken ? () => void other() : again} /> : null}
                <Row danger icon="ban" label={t("saw.cancel")} disabled={busy} onPress={() => void cancel()} />
            </Group>
            {visit.helper_kind === "person" && !visit.taken ? <TextLink page="visit" id={visit.id} onSent={reload} /> : null}
        </Screen>
    );
}

/** Where the photos were taken, said only as far as the phone knew it. */
function PhotoWords({ visit, hasPin }: { visit: SentVisit; hasPin: boolean }) {
    const place = photoPlace(visit.photos);
    if (place === "none") return null;
    if (!hasPin) return <Hint icon="map-pin">{t("saw.noPin")}</Hint>;
    if (place === "far") return <Notice title={t("saw.far", { metres: NEAR_METRES })} />;
    if (place === "no_place") return <Hint icon="map-pin">{t("saw.noPlace")}</Hint>;
    const times = visit.photos.map((photo) => photo.taken_at).sort();
    const first = times[0] ?? visit.visit_at;
    return <Hint icon="map-pin">{t("saw.at", { date: kampalaDate(first), from: kampalaTime(first), to: kampalaTime(times.at(-1) ?? first) })}</Hint>;
}

function Report({ visit, file, data }: AbroadProps & { visit: SentVisit }) {
    const { id } = file;
    const name = firstName(visit);
    const both = twoVisits(data.visits.filter(isSent));
    let corner = 0;
    const labels = visit.photos.map(({ kind }) => (kind === "corner" ? t("visitTask.cornerNumber", { number: ++corner }) : t(`visitPhoto.${kind}`)));
    const none = t("saw.noAnswer");
    return (
        <Screen
            back
            title={t("saw.title", { name })}
            footer={both ? <Button label={t("saw.compare")} onPress={() => router.push({ pathname: "/abroad/[id]/two", params: { id } })} /> : <Button label={t("saw.second")} onPress={() => router.push({ pathname: "/abroad/[id]/person", params: { id } })} />}
        >
            {visit.other_buyer ? (
                <Notice tone="stop" title={t("saw.otherBuyer")}>
                    {t("saw.otherBuyerBody")}
                </Notice>
            ) : null}
            <PhotoGrid>
                {visit.photos.map((photo, index) => (
                    <View key={photo.id} className="bg-paper">
                        <StoredPhoto bucket="visit-photos" path={photo.path} label={labels[index] ?? ""} height={130} />
                        <View className="px-2.5 py-1.5">
                            <Small>{photo.metres !== null && photo.metres > NEAR_METRES ? t("saw.photo", { what: labels[index] ?? "", metres: formatNumber(photo.metres) }) : (labels[index] ?? "")}</Small>
                        </View>
                    </View>
                ))}
            </PhotoGrid>
            <PhotoWords visit={visit} hasPin={file.latitude !== null} />
            <Facts
                items={[
                    { label: t("two.size"), value: visit.size_m2 === null ? none : t("saw.size", { size: formatNumber(visit.size_m2) }) },
                    { label: t("two.lives"), value: visit.lives_there ? t(`saw.lives.${visit.lives_there}`) : none },
                    { label: t("two.road"), value: visit.road ? t(`saw.road.${visit.road}`) : none },
                    { label: t("two.seller"), value: visit.seller_is ? t(`saw.seller.${visit.seller_is}`) : none },
                ]}
            />
            {visit.neighbours.map(({ side, words }, index) => (
                <View key={index} className="gap-1 rounded-panel bg-soft p-4.5">
                    <Small>{[t("saw.neighbour"), side && side.toLowerCase()].filter(Boolean).join(", ")}</Small>
                    <Body>{words}</Body>
                </View>
            ))}
            {visit.asks.includes("lc1") ? (
                <Section title={t("saw.lc1")}>
                    <Body>{visit.lc1_words ?? t(visit.lc1_met ? "saw.lc1Met" : "saw.lc1Not")}</Body>
                </Section>
            ) : null}
            {visit.extra ? (
                <Section title={visit.extra}>
                    <Body>{visit.extra_answer ?? none}</Body>
                </Section>
            ) : null}
            {visit.knows_seller === "yes" ? <Hint icon="triangle-alert">{t("saw.knows", { name })}</Hint> : null}
            <Hint icon="eye">{t("saw.told", { name })}</Hint>
        </Screen>
    );
}
