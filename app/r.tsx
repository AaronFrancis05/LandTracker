import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";

import { LinkState } from "@/components/LinkState";
import { ReportBody } from "@/components/ReportBody";
import { Hint, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { call } from "@/lib/market/api";
import { buildReport, type ReportSnapshot } from "@/lib/report/build";
import { useLoad } from "@/lib/useLoad";

interface SharedReport {
    created_at: string;
    snapshot: ReportSnapshot;
}

/** A report that somebody shared. It opens only while the link works. */
export default function SharedReportScreen() {
    const { link = "" } = useLocalSearchParams<{ link?: string }>();
    const { data: report, failed, retry } = useLoad(useCallback(() => call<SharedReport | null>("get_shared_report", { p_token: link }), [link]));
    if (!report) return <LinkState state={failed ? "offline" : report === null ? "gone" : "loading"} onRetry={retry} />;
    return (
        <Screen back title={t("report.name")}>
            <Hint icon="link">{t("report.byLink")}</Hint>
            <ReportBody view={buildReport(report.snapshot, report.created_at)} />
        </Screen>
    );
}
