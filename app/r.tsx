import Head from "expo-router/head";
import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";

import { ReportBody } from "@/components/ReportBody";
import { Loading } from "@/components/Skeleton";
import { EmptyState, ErrorState, Icon, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { buildReport, type ReportSnapshot } from "@/lib/report/build";
import { tokenFromHash } from "@/lib/report/link";
import { supabase } from "@/lib/supabase";

interface SharedReport {
    created_at: string;
    snapshot: ReportSnapshot;
}

/** A shared report. Opens without an account, and only while the link works. */
export default function SharedReportScreen() {
    const [report, setReport] = useState<SharedReport | "loading" | "none" | "offline">("loading");
    const [turn, setTurn] = useState(0);
    useEffect(() => {
        const load = async () => {
            const token = typeof window === "undefined" ? "" : tokenFromHash(window.location?.hash ?? "");
            if (!token) return setReport("none");
            const { data, error } = await supabase.rpc("get_shared_report", { p_token: token });
            setReport(error ? "offline" : ((data as SharedReport | null) ?? "none"));
        };
        void load();
    }, [turn]);

    const view = typeof report === "object" ? buildReport(report.snapshot, report.created_at) : null;
    return (
        <Screen middle={report === "none" || report === "offline"} lines={report === "none" ? "page" : undefined}>
            <Head>
                <title>{t("report.name")}</title>
                <meta name="robots" content="noindex" />
                <meta name="referrer" content="no-referrer" />
            </Head>
            {view ? (
                <>
                    {Platform.OS === "web" ? null : (
                        <View className="min-h-11 flex-row items-center justify-center gap-2 rounded-sheet bg-soft px-4">
                            <Icon name="lock" color="mutedForeground" size={16} />
                            <Text className="text-sm font-normal text-muted-foreground">{t("report.byLink")}</Text>
                        </View>
                    )}
                    <ReportBody view={view} />
                </>
            ) : null}
            {report === "loading" ? <Loading shape="page" /> : null}
            {report === "none" ? <EmptyState icon="unlink" title={t("report.unavailable")} body={t("report.unavailableBody")} /> : null}
            {report === "offline" ? (
                <ErrorState
                    offline
                    onRetry={() => {
                        setReport("loading");
                        setTurn(turn + 1);
                    }}
                />
            ) : null}
        </Screen>
    );
}
