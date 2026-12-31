import { useCallback } from "react";
import { Text, View } from "react-native";

import { NoLandFile } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { EmptyState, ErrorState, Icon, Screen, Small, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { CheckStatus } from "@/lib/checks";
import { formatDate } from "@/lib/format";
import { checkName } from "@/lib/landFile";
import { unwrap } from "@/lib/remote";
import { supabase } from "@/lib/supabase";
import { useLandFile } from "@/lib/useLandFile";
import { useLoad } from "@/lib/useLoad";

interface HistoryEvent {
    id: number;
    action: string;
    created_at: string;
    detail: { check_id?: string; status?: CheckStatus; to?: { status?: CheckStatus } | null };
}

const icons: Record<string, IconName> = {
    file_created: "file", file_changed: "pencil", check_saved: "check", check_removed: "undo", check_conflict: "arrow-left-right",
    document_added: "check", document_changed: "camera", document_removed: "trash",
    person_added: "user-plus", person_changed: "user", person_removed: "trash", report_shared: "share", report_cancelled: "ban",
};

function describe({ action, detail }: HistoryEvent): { text: string; icon: IconName; done: boolean } {
    const known = action in icons;
    const status = detail.to?.status ?? detail.status;
    const text = t(known ? (`event.${action}` as TextKey) : "event.other", { check: detail.check_id ? checkName(detail.check_id) : "", status: status ? t(`status.${status}`) : "" });
    const care = action === "check_saved" && status !== "ok";
    return { text, icon: care ? (status === "problem" ? "octagon-alert" : status === "warning" ? "triangle-alert" : "circle") : (icons[action] ?? "clock"), done: icons[action] === "check" && !care };
}

export default function History() {
    const land = useLandFile();
    const fileId = land?.file.id;
    const read = useCallback(async () => {
        if (!fileId) return [];
        const query = supabase.from("events").select("id,action,detail,created_at").eq("land_file_id", fileId);
        return unwrap(await query.order("id", { ascending: false }).limit(200)) as HistoryEvent[];
    }, [fileId]);
    const { data: events, failed, retry } = useLoad(read);

    if (!land) return <NoLandFile />;
    return (
        <Screen back title={t("history.title")} lead={t("history.help")}>
            {failed ? <ErrorState offline old={Boolean(events)} onRetry={retry} /> : !events ? <Loading shape="rows" /> : null}
            {events?.length === 0 ? <EmptyState icon="clock" title={t("history.none")} /> : null}
            {events?.length ? (
                <View accessibilityRole="list">
                    {events.map((event, index) => (
                        <Step key={event.id} event={event} last={index === events.length - 1} />
                    ))}
                </View>
            ) : null}
        </Screen>
    );
}

/** One thing that happened, on the line that goes down the page. */
function Step({ event, last }: { event: HistoryEvent; last: boolean }) {
    const { text, icon, done } = describe(event);
    return (
        <View className="min-h-[92px] flex-row gap-4.5">
            {last ? null : <View className="absolute bottom-0 left-[21px] top-11 w-0.5 bg-border" />}
            <View className={done ? "h-11 w-11 items-center justify-center rounded-full bg-primary" : "h-11 w-11 items-center justify-center rounded-full bg-sage"}>
                <Icon name={icon} color={done ? "onPrimary" : "primary"} size={22} />
            </View>
            <View className="flex-1 gap-0.5 pb-5">
                <Text className="text-base font-semibold text-foreground">{text}</Text>
                <Small>{formatDate(event.created_at)}</Small>
            </View>
        </View>
    );
}
