import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useState } from "react";
import { Platform, Share, Text, View } from "react-native";

import { NoLandFile } from "@/components/NotFound";
import { ReportBody } from "@/components/ReportBody";
import { Button, Group, Hint, Icon, IconButton, Row, Screen, Section, Segments, Switch } from "@/components/ui";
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
        <Screen back title={t("report.title")} lead={t("report.intro")} error={error}>
            <Section title={t("report.days")}>
                <Segments value={days} onChange={setDays} options={DAYS.map((value) => ({ value, label: t("report.dayCount", { count: value }) }))} />
            </Section>
            <View className="flex-row items-center gap-4 rounded-panel bg-share-note p-4.5">
                <Icon name="lock" color="primary" size={26} />
                <Text className="flex-1 text-base font-normal text-foreground">{t("report.anyone")}</Text>
            </View>
            {land.file.latitude !== null || land.people.some((person) => person.phone) ? (
                <Group>
                    {land.file.latitude !== null ? <Switch label={t("report.includePin")} value={pin} onChange={setPin} /> : null}
                    {land.people.some((person) => person.phone) ? <Switch label={t("report.includePhones")} value={phones} onChange={setPhones} /> : null}
                </Group>
            ) : null}
            <Button label={t("report.create")} busy={busy} onPress={() => void create()} />
            {links.length > 0 ? (
                <Section title={t("report.existing")}>
                    <Group>
                        {links.map((link) => {
                            const active = !link.revoked_at && new Date(link.expires_at) > new Date();
                            return (
                                <Row
                                    key={link.id}
                                    icon="link"
                                    label={t("report.madeOn", { date: formatDate(link.created_at) })}
                                    detail={link.revoked_at ? t("report.cancelled") : t(active ? "report.active" : "report.expired", { date: formatDate(link.expires_at) })}
                                    end={active ? <IconButton icon="trash" size={22} label={t("report.cancel")} disabled={busy} onPress={() => void cancel(link.id)} /> : undefined}
                                />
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
        <Screen
            back
            onBack={onClose}
            title={t("report.name")}
            error={Boolean(error)}
            footer={
                <>
                    {link ? <Button icon="share" label={t("report.shareLink")} busy={busy} onPress={() => void shareLink()} /> : null}
                    <Button kind={link ? "secondary" : "primary"} icon="file-text" label={t("report.sharePdf")} disabled={busy} onPress={() => void sharePdf()} />
                </>
            }
        >
            <Hint icon="link">{`${t(link ? "report.linkOnce" : "report.noHosting")} ${t("report.pdfNote")}`}</Hint>
            <ReportBody view={view} />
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
