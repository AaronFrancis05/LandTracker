import { router } from "expo-router";
import { useCallback, useState } from "react";

import { NotFound } from "@/components/NotFound";
import { Body, Button, EmptyState, ErrorState, Group, Loading, Row, Screen, TextField } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import { myProfile, reviewQueue, saveMyName } from "@/lib/market/api";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

/** Works on a phone and in a browser. The database refuses anyone who is not a reviewer. */
export default function ReviewList() {
    const { user } = useApp();
    const userId = user?.id;
    const read = useCallback(async () => {
        const profile = userId ? await myProfile(userId) : null;
        if (profile?.role !== "reviewer") return null;
        return { name: profile.display_name, rows: await reviewQueue() };
    }, [userId]);
    const { data, failed, reload } = useLoad(read);
    if (data === null) return <NotFound />;
    if (data && !data.name?.trim()) return <NameForm userId={userId ?? ""} onDone={reload} />;
    return (
        <Screen back title={t("review.title")}>
            {failed ? <ErrorState message={t("common.offline")} onRetry={() => void reload()} /> : null}
            {!data && !failed ? <Loading /> : null}
            {data?.rows.length === 0 ? <EmptyState icon="clipboard-text" title={t("review.emptyTitle")} /> : null}
            {data?.rows.length ? (
                <Group>
                    {data.rows.map((row) => (
                        <Row
                            key={row.id}
                            icon={row.open_reports > 0 ? "flag" : "file-text"}
                            iconColor={row.open_reports > 0 ? "destructive" : undefined}
                            label={row.area_name}
                            detail={[
                                t(`listingStatus.${row.status}`),
                                row.submitted_at && formatDate(row.submitted_at),
                                row.open_reports > 0 && t("review.openReports", { count: row.open_reports }),
                                row.missing.length > 0 ? t("review.missing", { count: row.missing.length }) : t("review.ready"),
                            ].filter(Boolean).join(". ")}
                            onPress={() => router.push({ pathname: "/review/[id]", params: { id: row.id } })}
                        />
                    ))}
                </Group>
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
        <Screen back title={t("review.title")} footer={<Button label={t("common.save")} busy={busy} disabled={!name.trim()} onPress={save} />}>
            <Body>{t("review.nameNeeded")}</Body>
            <TextField label={t("review.name")} value={name} onChangeText={setName} maxLength={80} autoComplete="name" />
            {error ? <ErrorState message={error} /> : null}
        </Screen>
    );
}
