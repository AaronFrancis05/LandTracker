import Head from "expo-router/head";
import { useEffect, useState } from "react";

import { ReportBody, ReportHead } from "@/components/ReportBody";
import { Loading } from "@/components/Skeleton";
import { EmptyState, ErrorState, Screen } from "@/components/ui";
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
    useEffect(() => {
        const load = async () => {
            const token = typeof window === "undefined" ? "" : tokenFromHash(window.location?.hash ?? "");
            if (!token) return setReport("none");
            const { data, error } = await supabase.rpc("get_shared_report", { p_token: token });
            setReport(error ? "offline" : ((data as SharedReport | null) ?? "none"));
        };
        void load();
    }, []);

    const view = typeof report === "object" ? buildReport(report.snapshot, report.created_at) : null;
    return (
        <Screen title={view?.title ?? t("report.title")} heading={view ? <ReportHead view={view} /> : undefined}>
            <Head>
                <title>{t("report.title")}</title>
                <meta name="robots" content="noindex" />
                <meta name="referrer" content="no-referrer" />
            </Head>
            {view ? <ReportBody view={view} /> : null}
            {report === "loading" ? <Loading shape="page" /> : null}
            {report === "none" ? <EmptyState icon="file-text" title={t("report.unavailable")} body={t("report.unavailableBody")} /> : null}
            {report === "offline" ? <ErrorState offline /> : null}
        </Screen>
    );
}
