import { useCallback, useEffect, useState } from "react";

import { NoLandFile } from "@/components/NotFound";
import { Body, EmptyState, ErrorState, Group, Loading, Row, Screen } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { CheckStatus } from "@/lib/checks";
import { formatDate } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { unwrap } from "@/lib/remote";
import { supabase } from "@/lib/supabase";
import { useLandFile } from "@/lib/useLandFile";

interface HistoryEvent {
    id: number;
    action: string;
    created_at: string;
    detail: { check_id?: string; status?: CheckStatus; to?: { status?: CheckStatus } | null };
}
const KNOWN = new Set([
    "file_created", "file_changed", "check_saved", "check_removed", "check_conflict", "document_added", "document_changed",
    "document_removed", "person_added", "person_changed", "person_removed", "report_shared", "report_cancelled",
]);

function describe({ action, detail }: HistoryEvent): string {
    const key: TextKey = KNOWN.has(action) ? (`event.${action}` as TextKey) : "event.other";
    const status = detail.to?.status ?? detail.status;
    return t(key, { check: detail.check_id ? checkName(detail.check_id) : "", status: status ? t(`status.${status}`) : "" });
}

export default function History() {
    const land = useLandFile();
    const fileId = land?.file.id;
    const [events, setEvents] = useState<HistoryEvent[] | null>(null);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (!fileId) return;
        try {
            const query = supabase.from("events").select("id,action,detail,created_at").eq("land_file_id", fileId);
            setEvents(unwrap(await query.order("id", { ascending: false }).limit(200)) as HistoryEvent[]);
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [fileId]);
    useEffect(() => {
        void Promise.resolve().then(load);
    }, [load]);

    if (!land) return <NoLandFile />;
    return (
        <Screen back title={t("history.title")}>
            <Body muted>{t("history.help")}</Body>
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void load()} /> : events === null ? <Loading /> : null}
            {events?.length === 0 ? <EmptyState title={t("history.none")} /> : null}
            {events?.length ? <Group>{events.map((event) => <Row key={event.id} label={describe(event)} detail={formatDate(event.created_at)} />)}</Group> : null}
        </Screen>
    );
}
