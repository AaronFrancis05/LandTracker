import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PlotBoundary } from "@/components/PlotBoundary";
import { Steps } from "@/components/Sources";
import { SyncStatus } from "@/components/SyncStatus";
import { Button, EmptyState, Group, Notice, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { placeText, proofIds, resultText, summarize, type ResultLook } from "@/lib/landFile";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { isBackendConfigured } from "@/lib/supabase";

const resultColor: Record<ResultLook, string> = { stop: "text-destructive", not_ready: "text-warning", careful: "text-warning", complete: "text-success" };

export default function MyLand() {
    const { user } = useApp();
    const store = useStore();
    if (!user) return <Welcome />;

    const files = store.files().filter((file) => !file.archived_at);
    return (
        <Screen title={t("land.title")} footer={<Button icon="add" label={t("land.start")} onPress={() => router.push("/file/new")} />}>
            <SyncStatus />
            {files.length === 0 ? (
                <EmptyState title={t("land.emptyTitle")} body={t("land.emptyBody")}>
                    <PlotBoundary statuses={EMPTY_PLOT} size={112} />
                </EmptyState>
            ) : (
                <Group>
                    {files.map((file) => {
                        const { result, lines } = summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
                        const { look, title } = resultText(result);
                        return (
                            <Row
                                key={file.id}
                                label={file.title}
                                detail={placeText(file) || undefined}
                                leading={<PlotBoundary statuses={lines.map((line) => line.status)} size={52} />}
                                onPress={() => router.push({ pathname: "/file/[id]", params: { id: file.id } })}
                            >
                                <Text className={`text-sm font-sans-semibold ${resultColor[look]}`}>{title}</Text>
                            </Row>
                        );
                    })}
                </Group>
            )}
            <Button kind="quiet" label={t("land.sample")} onPress={() => router.push("/sample")} />
        </Screen>
    );
}

const EMPTY_PLOT: DisplayStatus[] = Array.from({ length: 17 }, () => "todo");
const WELCOME_PLOT: DisplayStatus[] = Array.from({ length: 17 }, (_, index) => (index < 11 ? "ok" : "todo"));

function Welcome() {
    const { top } = useSafeAreaInsets();
    return (
        <ScrollView className="flex-1 bg-background" contentContainerClassName="pb-12" bounces={false}>
            <View className="bg-primary" style={{ paddingTop: top }}>
                <View className="w-full max-w-[640px] gap-6 self-center px-5 pb-8 pt-5">
                    <Text className="text-lg font-sans-bold text-on-primary">{t("app.name")}</Text>
                    <View className="items-center">
                        <PlotBoundary statuses={WELCOME_PLOT} size={176} onGreen />
                    </View>
                    <View className="gap-3">
                        <Text accessibilityRole="header" aria-level={1} className="text-3xl font-sans-bold text-on-primary">
                            {t("app.tagline")}
                        </Text>
                        <Text className="text-base font-sans text-on-primary">{t("app.promise")}</Text>
                    </View>
                    <View className="gap-3">
                        <Button kind="onGreen" label={t("land.start")} onPress={() => router.push("/sign-in")} />
                        <Button kind="onGreenQuiet" label={t("land.sample")} onPress={() => router.push("/sample")} />
                    </View>
                </View>
            </View>
            <View className="w-full max-w-[640px] gap-5 self-center px-5 pt-3">
                {isBackendConfigured ? null : <Notice tone="warning">{t("app.notConfigured")}</Notice>}
                <Section title={t("land.how")}>
                    <Steps steps={[t("land.how1"), t("land.how2"), t("land.how3")]} />
                </Section>
            </View>
        </ScrollView>
    );
}
