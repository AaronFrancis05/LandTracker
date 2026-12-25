import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GuideList } from "@/components/GuideList";
import { ResultLabel } from "@/components/LandResult";
import { PlotBoundary } from "@/components/PlotBoundary";
import { Steps } from "@/components/Sources";
import { SyncStatus } from "@/components/SyncStatus";
import { Body, Button, EmptyState, Group, Icon, Notice, Screen, Section } from "@/components/ui";
import { components } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { describeLand, placeText, proofIds, resultText, summarize } from "@/lib/landFile";
import { useApp, useStore } from "@/lib/session/AppProvider";
import type { LandFile } from "@/lib/store/types";
import { isBackendConfigured } from "@/lib/supabase";

export default function MyLand() {
    const { user } = useApp();
    const store = useStore();
    if (!user) return <Welcome />;

    const files = store.files().filter((file) => !file.archived_at);
    return (
        <Screen title={t("land.title")} footer={<Button icon="plus" label={t("land.start")} onPress={() => router.push("/file/new")} />}>
            <SyncStatus />
            {files.length === 0 ? (
                <EmptyState title={t("land.emptyTitle")} body={t("land.emptyBody")}>
                    <PlotBoundary statuses={EMPTY_PLOT} size={160} />
                </EmptyState>
            ) : (
                <Group>
                    {files.map((file) => (
                        <FileRow key={file.id} file={file} />
                    ))}
                </Group>
            )}
            <Section title={t("land.read")}>
                <GuideList />
            </Section>
        </Screen>
    );
}

function FileRow({ file }: { file: LandFile }) {
    const store = useStore();
    const { result, lines } = summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/file/[id]", params: { id: file.id } })}
            className="-mx-3 flex-row items-center gap-5 rounded-control px-3 py-5 active:bg-surface"
        >
            <PlotBoundary statuses={lines.map((line) => line.status)} size={72} />
            <View className="flex-1 gap-1">
                <Text numberOfLines={2} className="text-lg font-sans-semibold text-foreground">
                    {file.title}
                </Text>
                <Body muted>{placeText(file) || describeLand(file)}</Body>
                <ResultLabel {...resultText(result)} />
            </View>
            <Icon name="caret-right" color="control" size={20} />
        </Pressable>
    );
}

const PLOT_CHECKS = 17;
const EMPTY_PLOT: DisplayStatus[] = Array.from({ length: PLOT_CHECKS }, () => "todo");
const WELCOME_DONE = 11;

/** The boundary is walked once, one check at a time, to show what the app does. */
function useWalkedPlot(): DisplayStatus[] {
    const [done, setDone] = useState(0);
    useEffect(() => {
        let timer: ReturnType<typeof setInterval> | undefined;
        void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
            if (still) return setDone(WELCOME_DONE);
            timer = setInterval(() => setDone((count) => Math.min(count + 1, WELCOME_DONE)), 70);
        });
        return () => clearInterval(timer);
    }, []);
    return EMPTY_PLOT.map((todo, index) => (index < done ? "ok" : todo));
}

function Welcome() {
    const { top } = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const focused = useIsFocused();
    const plot = useWalkedPlot();
    // On a short phone the drawing gives way, so the first button is in view.
    const plotSize = Math.max(112, Math.min(224, height - 560));
    return (
        <ScrollView className="flex-1 bg-background" contentContainerClassName="pb-16" bounces={false}>
            {focused ? <StatusBar style="light" /> : null}
            {/* Leaves the next heading in view, so people can see there is more below. */}
            <View className="bg-primary" style={{ paddingTop: top, minHeight: height - components.tabBar.height * 2 }}>
                <View className="w-full max-w-[640px] flex-1 gap-8 self-center px-6 pb-8 pt-6">
                    <Text className="text-lg font-sans-bold text-on-primary">{t("app.name")}</Text>
                    <View className="flex-1 items-center justify-center">
                        <PlotBoundary statuses={plot} size={plotSize} onGreen />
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
            <View className="w-full max-w-[640px] gap-6 self-center px-6 pt-4">
                {isBackendConfigured ? null : <Notice tone="warning">{t("app.notConfigured")}</Notice>}
                <Section title={t("land.how")}>
                    <Steps steps={[t("land.how1"), t("land.how2"), t("land.how3")]} />
                </Section>
                <Section title={t("land.read")}>
                    <GuideList />
                </Section>
            </View>
        </ScrollView>
    );
}
