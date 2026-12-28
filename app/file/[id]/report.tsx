import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useState } from "react";
import { Platform, Share, View } from "react-native";

import { NoLandFile } from "@/components/NotFound";
import { ReportBody, ReportHead } from "@/components/ReportBody";
import { Body, Button, Chips, ErrorState, Group, Notice, Row, Screen, Section, Toggle } from "@/components/ui";
import { t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { formatDate } from "@/lib/format";
import { unwrap } from "@/lib/remote";
import { buildReport, type ReportSnapshot } from "@/lib/report/build";
import { reportHtml } from "@/lib/report/html";
import { reportLink } from "@/lib/report/link";
import { useApp } from "@/lib/session/AppProvider";
import { supabase } from "@/lib/supabase";
import { useAction } from "@/lib/useAction";
import { useLandFile } from "@/lib/useLandFile";

const DAYS = ["7", "30", "90"] as const;

interface MadeReport {
    token: string;
    created_at: string;
    snapshot: ReportSnapshot;
}
interface SavedReport {
    id: string;
    created_at: string;
    expires_at: string;
    revoked_at: string | null;
}

export default function ReportScreen() {
    const { store, syncNow } = useApp();
    const land = useLandFile();
    const [days, setDays] = useState<(typeof DAYS)[number]>("7");
    const [pin, setPin] = useState(false);
    const [phones, setPhones] = useState(false);
    const [made, setMade] = useState<MadeReport | null>(null);
    const [links, setLinks] = useState<SavedReport[]>([]);
    const { busy, error, run } = useAction();
    const fileId = land?.file.id;

    const loadLinks = useCallback(async () => {
        if (!fileId) return;
        const query = supabase.from("reports").select("id,created_at,expires_at,revoked_at").eq("land_file_id", fileId);
        const { data } = await query.order("created_at", { ascending: false });
        if (data) setLinks(data as SavedReport[]);
    }, [fileId]);
    useEffect(() => {
        void Promise.resolve().then(loadLinks);
    }, [loadLinks]);

    if (!land || !fileId) return <NoLandFile />;

    // The server makes the copy from its own rows, so everything must be online first.
    const create = () =>
        run(async () => {
            await syncNow();
            const waiting = store.outbox().size > 0 || store.checks(fileId).some((check) => check.conflict);
            if (waiting) throw new Error(t("report.syncFirst"));
            const answer = await supabase.rpc("create_report", {
                p_land_file_id: fileId, p_days: Number(days), p_include_pin: pin, p_include_phones: phones,
            });
            if (answer.error) throw new Error(t("common.offline"));
            setMade(unwrap(answer) as MadeReport);
            await loadLinks();
        });
    const cancel = (id: string) =>
        run(async () => {
            if (!(await confirm(t("report.cancelConfirm"), t("report.cancel")))) return;
            const { error: failure } = await supabase.rpc("revoke_report", { p_report_id: id });
            if (failure) throw new Error(t("common.offline"));
            await loadLinks();
        });

    if (made) return <Made made={made} onClose={() => setMade(null)} />;
    return (
        <Screen back title={t("report.title")} footer={<Button label={t("report.create")} busy={busy} onPress={() => void create()} />}>
            {error ? <ErrorState message={error} /> : null}
            <Body>{t("report.intro")}</Body>
            <Section title={t("report.days")}>
                <Chips label={t("report.days")} value={days} onChange={(next) => setDays(next)} options={DAYS.map((value) => ({ value, label: t("report.dayCount", { count: value }) }))} />
            </Section>
            <Group>
                {land.file.latitude !== null ? <Toggle label={t("report.includePin")} value={pin} onChange={setPin} /> : null}
                {land.people.some((person) => person.phone) ? <Toggle label={t("report.includePhones")} value={phones} onChange={setPhones} /> : null}
            </Group>
            <Notice>{t("app.notGuarantee")}</Notice>
            {links.length > 0 ? (
                <Section title={t("report.existing")}>
                    <Group>
                        {links.map((link) => {
                            const active = !link.revoked_at && new Date(link.expires_at) > new Date();
                            return (
                                <View key={link.id}>
                                    <Row
                                        icon="link-simple"
                                        iconColor={active ? undefined : "mutedForeground"}
                                        label={t("report.madeOn", { date: formatDate(link.created_at) })}
                                        detail={link.revoked_at ? t("report.cancelled") : t(active ? "report.active" : "report.expired", { date: formatDate(link.expires_at) })}
                                    />
                                    {active ? <Row danger icon="prohibit" disabled={busy} label={t("report.cancel")} onPress={() => void cancel(link.id)} /> : null}
                                </View>
                            );
                        })}
                    </Group>
                </Section>
            ) : null}
        </Screen>
    );
}

function Made({ made, onClose }: { made: MadeReport; onClose(): void }) {
    const { error, busy, run } = useAction();
    const view = buildReport(made.snapshot, made.created_at);
    const link = reportLink(made.token);

    const shareLink = () =>
        run(async () => {
            if (!link) return;
            const message = t("report.message", { title: view.title, link });
            if (Platform.OS === "web" && !navigator.share) await navigator.clipboard.writeText(link);
            else await Share.share({ message });
        });
    const sharePdf = () =>
        run(async () => {
            const html = reportHtml(view);
            if (Platform.OS === "web") return printOnWeb(html);
            const { uri } = await Print.printToFileAsync({ html });
            await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: view.title });
        });
    return (
        <Screen title={view.title} heading={<ReportHead view={view} />}>
            <View className="gap-3">
                {link ? (
                    <>
                        <Notice>{t("report.linkOnce")}</Notice>
                        <Button icon="link-simple" label={t("report.shareLink")} busy={busy} onPress={() => void shareLink()} />
                    </>
                ) : (
                    <Notice>{t("report.noHosting")}</Notice>
                )}
                <Button kind="secondary" icon="file-pdf" label={t("report.sharePdf")} disabled={busy} onPress={() => void sharePdf()} />
                <Body muted>{t("report.pdfNote")}</Body>
                {error ? <ErrorState /> : null}
            </View>
            <ReportBody view={view} />
            <Button kind="secondary" label={t("common.close")} onPress={onClose} />
        </Screen>
    );
}

/** Printing the whole page would include the buttons, so the report is printed from its own frame. */
function printOnWeb(html: string) {
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    frame.srcdoc = html;
    frame.onload = () => {
        const page = frame.contentWindow;
        if (!page) return;
        page.onafterprint = () => frame.remove();
        page.print();
    };
    document.body.append(frame);
}
