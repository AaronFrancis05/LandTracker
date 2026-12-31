import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { Initials } from "@/components/Avatar";
import { NumberCard, SeenRow, Stars } from "@/components/helpers/parts";
import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Body, Button, Choices, ErrorState, Facts, Group, Hint, Pair, Row, Screen, Section, Small, TextField, Title } from "@/components/ui";
import { t } from "@/i18n";
import { callNumber } from "@/lib/call";
import { formatDate, formatUgx } from "@/lib/format";
import { getHelper, reportHelper } from "@/lib/helpers/api";
import { HELPER_REPORTS, LANGUAGES, type Helper, type HelperReportReason, type SeenPaper } from "@/lib/helpers/types";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const PAPERS: Record<Helper["kind"], SeenPaper[]> = { surveyor: ["certificate", "board_list"], advocate: ["certificate", "board_list"], company: ["registration", "tax", "office_visit"] };

const languageName = (one: string) => LANGUAGES.map((id) => (id === one ? t(`language.${id}`) : "")).join("") || one;

function seenOf(helper: Helper, paper: SeenPaper): string | null {
    const day = helper.seen[paper];
    if (!day) return null;
    return paper === "certificate" && helper.certificate_year ? t("helper.forYear", { year: helper.certificate_year }) : t("helper.seen", { date: formatDate(day) });
}

export default function HelperProfile() {
    const { id, land, abroad } = useLocalSearchParams<{ id: string; land?: string; abroad?: string }>();
    const { data: helper, failed, reload, retry } = useLoad(useCallback(() => getHelper(id), [id]));
    const [reporting, setReporting] = useState(false);
    const [reported, setReported] = useState(false);
    if (helper === null) return <NotFound />;
    if (!helper) {
        return (
            <Screen back title="">
                {failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
            </Screen>
        );
    }
    if (reporting) {
        return (
            <Report
                id={id}
                name={helper.name}
                onBack={() => setReporting(false)}
                onDone={() => {
                    setReporting(false);
                    setReported(true);
                    void reload();
                }}
            />
        );
    }
    const { phone, words, days, charges_percent: percent, charges_visit: visit } = helper;
    const passed = { ...(land && { land }), ...(abroad && { abroad }) };
    const main =
        helper.kind === "company" ? (
            <Button label={t("helper.choose")} onPress={() => router.push({ pathname: "/helper/allow", params: { helper: id, name: helper.name, ...passed } })} />
        ) : (
            <Button label={t("helper.ask")} onPress={() => router.push({ pathname: "/helper/ask", params: { kind: helper.kind, to: id, ...passed } })} />
        );
    const charges = [
        ...(percent === null ? [] : [{ label: t("helper.sell"), value: t("helper.percent", { percent }) }]),
        ...(visit === null ? [] : [{ label: t("helper.visit"), value: formatUgx(visit) }]),
    ];
    return (
        <Screen
            back
            title=""
            ownTitle
            onRefresh={reload}
            footer={
                helper.is_me ? undefined : phone ? (
                    <Pair>
                        <Button kind="secondary" icon="phone" label={t("helper.call")} onPress={() => void callNumber(phone)} />
                        {main}
                    </Pair>
                ) : (
                    main
                )
            }
        >
            <View className="flex-row items-center gap-4.5">
                <Initials name={helper.name} size={84} />
                <View className="flex-1 gap-1">
                    <Title size="2xl">{helper.name}</Title>
                    <Small>{helper.area_name}</Small>
                    <Stars stars={helper.stars} />
                </View>
            </View>
            {helper.is_me ? <Hint icon="eye">{t("helper.me")}</Hint> : null}
            {reported ? <Hint icon="check">{t("helper.reported")}</Hint> : null}
            <View className="flex-row flex-wrap gap-2">
                <NumberCard value={helper.jobs > 0 ? String(helper.jobs) : t("helper.none")} label={t("helper.jobs")} />
                <NumberCard value={days === null ? t("helper.unknown") : days <= 1 ? t("helper.day") : t("helper.days", { count: Math.round(days) })} label={t("helper.time")} />
                <NumberCard value={String(helper.languages.length)} label={t("helper.languages")} />
            </View>
            <Facts
                items={[
                    { label: t("helper.does"), value: helper.works.map((work) => t(`work.${work}`)).join(", ") },
                    ...(helper.languages.length > 0 ? [{ label: t("helper.languages"), value: helper.languages.map(languageName).join(", ") }] : []),
                ]}
            />
            {helper.by_video ? <Hint icon="video">{t("helper.video")}</Hint> : null}
            <Section title={t("helper.papers")}>
                <Group>
                    {PAPERS[helper.kind].map((paper) => (
                        <SeenRow key={paper} label={t(`helper.paper.${paper}`)} seen={seenOf(helper, paper)} />
                    ))}
                </Group>
                <Small>{t("helper.papersHelp")}</Small>
            </Section>
            {charges.length > 0 ? (
                <Section title={t("helper.charges")}>
                    <Facts items={charges} />
                    <Small>{t("helper.chargesHelp")}</Small>
                </Section>
            ) : null}
            {words ? (
                <View className="gap-1 rounded-panel bg-soft p-4.5">
                    <Body strong>{words.area_name ? t(words.side === "owner" ? "helper.owner" : "helper.buyer", { area: words.area_name }) : t(words.side === "owner" ? "helper.ownerPlain" : "helper.buyerPlain")}</Body>
                    <Body>{words.text}</Body>
                </View>
            ) : null}
            {helper.is_me ? null : (
                <Group>
                    <Row icon="flag" label={t("helper.report")} onPress={() => setReporting(true)} />
                </Group>
            )}
        </Screen>
    );
}

function Report({ id, name, onBack, onDone }: { id: string; name: string; onBack(): void; onDone(): void }) {
    const [reason, setReason] = useState<HelperReportReason | null>(null);
    const [detail, setDetail] = useState("");
    const { busy, error, run } = useAction();
    const send = () =>
        reason &&
        void run(async () => {
            await reportHelper(id, reason, detail);
            onDone();
        });
    return (
        <Screen back large onBack={onBack} title={t("helper.report")} lead={name} error={error} footer={<Button label={t("helper.send")} busy={busy} disabled={!reason} onPress={send} />}>
            <Choices value={reason} onChange={(next) => setReason(next)} options={HELPER_REPORTS.map((value) => ({ value, label: t(`helperReport.${value}`) }))} />
            <TextField multiline optional label={t("helper.detail")} placeholder={t("rate.wordsExample")} value={detail} onChangeText={setDetail} maxLength={1000} />
        </Screen>
    );
}
