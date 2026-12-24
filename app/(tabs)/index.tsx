import { router } from "expo-router";
import { Text, View } from "react-native";

import { SyncStatus } from "@/components/SyncStatus";
import { Body, Button, EmptyState, Notice, Row, Screen, statusLook } from "@/components/ui";
import { t } from "@/i18n";
import { placeText, proofIds, resultText, summarize } from "@/lib/landFile";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { isBackendConfigured } from "@/lib/supabase";

const look = { stop: statusLook.problem, not_ready: statusLook.no_proof, complete: statusLook.ok } as const;

export default function MyLand() {
    const { user } = useApp();
    const store = useStore();
    if (!user) return <Welcome />;

    const files = store.files().filter((file) => !file.archived_at);
    return (
        <Screen title={t("land.title")}>
            <SyncStatus />
            {files.length === 0 ? <EmptyState icon="map-outline" title={t("land.emptyTitle")} body={t("land.emptyBody")} /> : null}
            {files.map((file) => {
                const { result } = summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
                return (
                    <Row
                        key={file.id}
                        label={file.title}
                        detail={placeText(file) || undefined}
                        icon={look[result.kind].icon}
                        iconColor={look[result.kind].color}
                        onPress={() => router.push({ pathname: "/file/[id]", params: { id: file.id } })}
                    >
                        <Text className="text-sm font-sans-bold text-primary">{resultText(result).title}</Text>
                    </Row>
                );
            })}
            <Button icon="add" label={t("land.start")} onPress={() => router.push("/file/new")} />
            <Button kind="secondary" label={t("land.sample")} onPress={() => router.push("/sample")} />
        </Screen>
    );
}

function Welcome() {
    return (
        <Screen>
            <View className="gap-3 pt-8">
                <Text className="text-lg font-sans-bold text-accent-text">{t("app.name")}</Text>
                <Text accessibilityRole="header" className="text-4xl font-sans-extrabold text-primary">
                    {t("app.tagline")}
                </Text>
                <Body>{t("app.promise")}</Body>
            </View>
            {isBackendConfigured ? null : <Notice>{t("app.notConfigured")}</Notice>}
            <Button label={t("land.start")} onPress={() => router.push("/sign-in")} />
            <Button kind="secondary" label={t("land.sample")} onPress={() => router.push("/sample")} />
        </Screen>
    );
}
