import { router } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { NotFound } from "@/components/NotFound";
import { Loading } from "@/components/Skeleton";
import { Button, EmptyState, ErrorState, Group, LinkCard, Row, Screen, Section, Segments, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import { proQueue } from "@/lib/helpers/api";
import { myProfile, reviewQueue, saveMyName } from "@/lib/market/api";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** Works on a phone and in a browser. The database refuses anyone who is not a reviewer. */
export default function ReviewList() {
    const { user, features } = useApp();
    const withPros = features.helpers_enabled;
    const userId = user?.id;
    const read = useCallback(async () => {
        const profile = userId ? await myProfile(userId) : null;
        if (profile?.role !== "reviewer") return null;
        const [rows, pros] = await Promise.all([reviewQueue(), withPros ? proQueue() : []]);
        return { name: profile.display_name, rows, pros };
    }, [userId, withPros]);
    const { data, failed, reload, retry } = useLoad(read);
    const [part, setPart] = useState<"all" | "ready" | "waiting">("all");
    if (data === null) return <NotFound />;
    if (data && !data.name?.trim()) return <NameForm userId={userId ?? ""} onDone={reload} />;
    const rows = data?.rows ?? [];
    const pros = data?.pros ?? [];
    const ready = rows.filter((row) => row.missing.length === 0);
    const waiting = rows.filter((row) => row.missing.length > 0);
    const shown = part === "ready" ? ready : part === "waiting" ? waiting : rows;
    const reports = (count: number) => (count === 1 ? t("review.openReport") : t("review.openReports", { count }));
    return (
        <Screen back large title={t("review.title")} lead={rows.length > 0 ? t(rows.length === 1 ? "review.needOne" : "review.need", { count: rows.length }) : undefined} onRefresh={reload}>
            {failed ? <ErrorState offline old={Boolean(data)} onRetry={retry} /> : null}
            {!data && !failed ? <Loading shape="iconRows" /> : null}
            {data && rows.length + pros.length === 0 ? <EmptyState icon="file-text" title={t("review.emptyTitle")} /> : null}
            {rows.length > 0 ? (
                <>
                    <Segments
                        value={part}
                        onChange={setPart}
                        options={[
                            { value: "all", label: t("review.all", { count: rows.length }) },
                            { value: "ready", label: t("review.readyCount", { count: ready.length }) },
                            { value: "waiting", label: t("review.waiting", { count: waiting.length }) },
                        ]}
                    />
                    <View className="gap-3">
                        {shown.map((row) => (
                            <LinkCard
                                key={row.id}
                                icon={row.open_reports > 0 ? "flag" : "file-text"}
                                label={row.area_name}
                                detail={[t(`listingStatus.${row.status}`), row.submitted_at && formatDate(row.submitted_at)].filter(Boolean).join(", ")}
                                status={{
                                    sign: row.missing.length > 0 ? "attention" : "done",
                                    text: [row.open_reports > 0 && reports(row.open_reports), row.missing.length > 0 ? t("review.missing", { count: row.missing.length }) : t("review.ready")].filter(Boolean).join(". "),
                                }}
                                onPress={() => router.push({ pathname: "/review/[id]", params: { id: row.id } })}
                            />
                        ))}
                    </View>
                </>
            ) : null}
            {pros.length > 0 ? (
                <Section title={t("proReview.row")}>
                    <Group>
                        {pros.map((pro) => (
                            <Row
                                key={pro.id}
                                label={pro.name}
                                detail={[t(`help.${pro.kind}`), pro.area_name].join(", ")}
                                status={{ sign: "attention", text: pro.open_reports > 0 ? reports(pro.open_reports) : t(pro.new_paper ? "proReview.newPaper" : "proReview.waiting") }}
                                onPress={() => router.push({ pathname: "/review/pro/[id]", params: { id: pro.id } })}
                            />
                        ))}
                    </Group>
                </Section>
            ) : null}
        </Screen>
    );
}

function NameForm({ userId, onDone }: { userId: string; onDone(): Promise<void> }) {
    const [name, setName] = useState("");
    const { busy, error, run } = useAction();
    const save = () =>
        void run(async () => {
            await saveMyName(userId, name.trim());
            await onDone();
        });
    return (
        <Screen back large title={t("review.name")} lead={t("review.nameNeeded")} error={error} footer={<Button label={t("common.save")} busy={busy} disabled={!name.trim()} onPress={save} />}>
            <TextField label={t("review.name")} placeholder={t("example.name")} value={name} onChangeText={setName} maxLength={80} autoComplete="name" />
        </Screen>
    );
}
