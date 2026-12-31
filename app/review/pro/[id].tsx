import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, View } from "react-native";

import { Initials } from "@/components/Avatar";
import { Loading } from "@/components/Skeleton";
import { Sheet, sheetGone } from "@/components/Sheet";
import { Body, Button, Card, ErrorState, Facts, Group, Hint, Pair, Row, Screen, Section, Small, TextField, Title } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import { callNumber } from "@/lib/call";
import { confirm } from "@/lib/confirm";
import { formatDate } from "@/lib/format";
import { decidePro, decideProReport, recordProCheck, reviewPro } from "@/lib/helpers/api";
import type { PaperKind, ProCheck, ProKind, ProReview } from "@/lib/helpers/types";
import { openIdPhoto, signedUrl } from "@/lib/market/api";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const CHECKS: Record<ProKind, ProCheck[]> = {
    surveyor: ["certificate", "board_list", "id_match", "phone_call", "office_visit"],
    advocate: ["certificate", "board_list", "id_match", "phone_call", "office_visit"],
    company: ["registration", "authority", "id_match", "phone_call", "tax", "office_visit"],
};
const HELP: Partial<Record<ProCheck, TextKey>> = { board_list: "proReview.board_listHelp", registration: "proReview.registrationHelp", id_match: "proReview.idNote" };
const PAPER_OF: Partial<Record<ProCheck, PaperKind>> = { certificate: "certificate", registration: "registration", authority: "authority", tax: "tax", office_visit: "office" };

/** A person looks at every professional before they show to others. The database refuses anyone who is not a reviewer. */
export default function ReviewPro() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { data: pro, failed, reload, retry } = useLoad(useCallback(() => reviewPro(id), [id]));
    const [openCheck, setOpenCheck] = useState<ProCheck | null>(null);
    const [reason, setReason] = useState("");
    const [wrong, setWrong] = useState<string | null>(null);
    const { busy, error, run } = useAction();
    if (!pro) return <Screen back title={t("proReview.title")}>{failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}</Screen>;
    const act = (work: () => Promise<unknown>) =>
        void run(async () => {
            await sheetGone();
            await work();
            await reload();
        });
    const approved = pro.status === "approved";
    const no = async () => {
        if (!reason.trim()) return setWrong(t("review.reasonNeeded"));
        if (approved && !(await confirm(t("proReview.stopConfirm"), t("proReview.stop")))) return;
        act(() => decidePro(id, false, reason));
    };
    const yes = async () => {
        if (await confirm(t("proReview.joinConfirm"), t("proReview.join"))) {
            void run(async () => {
                await decidePro(id, true, "");
                router.back();
            });
        }
    };
    const sayNo = <Button kind="plain" danger={approved} label={t(approved ? "proReview.stop" : "proReview.sayNo")} disabled={busy} onPress={() => void no()} />;
    return (
        <Screen back title="" ownTitle onRefresh={reload} error={error} footer={pro.status === "pending" ? <Pair>{sayNo}<Button label={t("proReview.join")} busy={busy} disabled={pro.missing.length > 0} onPress={() => void yes()} /></Pair> : approved ? sayNo : undefined}>
            <View className="flex-row items-center gap-4">
                <Initials name={pro.name} size={68} />
                <View className="flex-1 gap-1">
                    <Title size="2xl">{pro.name}</Title>
                    <Small>{pro.area_name}</Small>
                </View>
            </View>
            <Facts
                items={[
                    { label: t("pro.number"), value: pro.registration_no },
                    { label: t("helper.does"), value: pro.works.map((work) => t(`work.${work}`)).join(", ") },
                    ...(pro.phone ? [{ label: t("pro.phone"), value: pro.phone }] : []),
                ]}
            />
            {pro.reports.filter((report) => report.status === "open").map((report) => (
                <Card key={report.id}>
                    <Body strong>{t(`helperReport.${report.reason}`)}</Body>
                    {report.detail ? <Body>{report.detail}</Body> : null}
                    <Small>{formatDate(report.created_at)}</Small>
                    <Pair>
                        <Button small kind="plain" label={t("proReview.dismiss")} disabled={busy} onPress={() => act(() => decideProReport(report.id, false))} />
                        <Button small kind="secondary" label={t("proReview.uphold")} disabled={busy} onPress={() => act(() => decideProReport(report.id, true))} />
                    </Pair>
                </Card>
            ))}
            <Section title={t("proReview.look")} help={t("proReview.lookHelp")}>
                <Group>
                    {CHECKS[pro.kind].map((check) => {
                        const { sign, text } = standing(pro, check);
                        return <Row key={check} label={checkLabel(pro, check)} detail={HELP[check] && check !== "id_match" ? t(HELP[check]) : undefined} status={{ sign, text }} disabled={busy} onPress={() => setOpenCheck(check)} />;
                    })}
                </Group>
            </Section>
            {pro.missing.length > 0 ? <Hint icon="circle-help">{t("proReview.missing", { count: pro.missing.length })}</Hint> : null}
            {pro.status === "pending" || approved ? <TextField multiline optional label={t("proReview.reason")} placeholder={t("example.sayNo")} help={t("proReview.reasonHelp")} value={reason} onChangeText={(text) => (setReason(text), setWrong(null))} error={wrong} maxLength={500} /> : null}
            {openCheck ? <CheckSheet pro={pro} check={openCheck} onClose={() => setOpenCheck(null)} act={(work) => { setOpenCheck(null); act(work); }} /> : null}
        </Screen>
    );
}

/** The newest certificate decides which year is looked at. */
const yearOf = (pro: ProReview) => Math.max(pro.year, ...pro.papers.map((paper) => paper.year ?? 0));
const checkLabel = (pro: ProReview, check: ProCheck) => t(`proReview.${check}`, { year: yearOf(pro) });

function standing(pro: ProReview, check: ProCheck): { sign: "done" | "stop" | "todo"; text: string } {
    const last = pro.checks.filter((one) => one.check_type === check && (check !== "certificate" || one.year === yearOf(pro))).at(-1);
    if (!last) return { sign: "todo", text: t("proReview.notYet") };
    return { sign: last.ok ? "done" : "stop", text: t(last.ok ? "proReview.seen" : "proReview.wrong", { date: formatDate(last.seen_on) }) };
}

function CheckSheet({ pro, check, onClose, act }: { pro: ProReview; check: ProCheck; onClose(): void; act(work: () => Promise<unknown>): void }) {
    const kind = PAPER_OF[check];
    const papers = pro.papers.filter((paper) => paper.kind === kind);
    const help = HELP[check];
    const say = (ok: boolean) => () => act(() => recordProCheck(pro.id, check, ok, check === "certificate" ? yearOf(pro) : null));
    return (
        <Sheet title={checkLabel(pro, check)} lead={help && t(help)} onClose={onClose}>
            <Group>
                {papers.map((paper) => (
                    <Row key={paper.id} icon="file-text" label={t("proReview.paper")} detail={paper.year ? String(paper.year) : undefined} onPress={() => act(async () => Linking.openURL(await signedUrl("pro-papers", paper.path)))} />
                ))}
                {check === "id_match" ? pro.id_files.map((path) => <Row key={path} icon="id-card" label={t("proReview.id")} onPress={() => act(async () => Linking.openURL(await openIdPhoto(path)))} />) : null}
                {check === "phone_call" && pro.phone ? <Row acts icon="phone" label={t("job.call", { name: pro.phone })} onPress={() => void callNumber(pro.phone ?? "")} /> : null}
                <Row acts icon="circle-check" label={t("proReview.yes")} onPress={say(true)} />
                <Row danger icon="x" label={t("proReview.no")} onPress={say(false)} />
            </Group>
        </Sheet>
    );
}
