import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { Contours } from "@/components/Contours";
import { FirstDownload } from "@/components/FirstDownload";
import { GuideList } from "@/components/GuideList";
import { ResultLabel } from "@/components/LandResult";
import { Appear, Press } from "@/components/motion";
import { Photo } from "@/components/Photo";
import { PlotBoundary } from "@/components/PlotBoundary";
import { SyncStatus } from "@/components/SyncStatus";
import { Workflow } from "@/components/Workflow";
import { Button, EmptyState, Notice, photoMoves, PhotoStatusBar, Screen, Section, Small } from "@/components/ui";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { describeLand, placeText, proofIds, resultText, summarize } from "@/lib/landFile";
import { useOpened } from "@/lib/opened";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { DOWNLOADED } from "@/lib/store/sync";
import type { LandFile } from "@/lib/store/types";
import { isBackendConfigured } from "@/lib/supabase";
import { useWalk } from "@/lib/useWalk";

export default function MyLand() {
    const { user } = useApp();
    const store = useStore();
    if (!user) return <Welcome />;

    const files = store.files().filter((file) => !file.archived_at);
    const arriving = files.length === 0 && !store.meta(DOWNLOADED);
    return (
        <Screen title={t("land.title")} footer={<Button icon="plus" label={t("land.start")} onPress={() => router.push("/file/new")} />}>
            {arriving ? null : <SyncStatus />}
            {arriving ? (
                <FirstDownload />
            ) : files.length === 0 ? (
                <EmptyState title={t("land.emptyTitle")} body={t("land.emptyBody")}>
                    <Photo name="mark" height={200} />
                </EmptyState>
            ) : (
                <View className="gap-3">
                    {files.map((file, index) => (
                        <Appear key={file.id} index={index}>
                            <FileCard file={file} />
                        </Appear>
                    ))}
                </View>
            )}
            <Section title={t("land.read")}>
                <GuideList slide />
            </Section>
        </Screen>
    );
}

function FileCard({ file }: { file: LandFile }) {
    const store = useStore();
    const { result, lines } = summarize(file, store.checks(file.id), proofIds(store.documents(file.id)));
    return (
        <Press
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/file/[id]", params: { id: file.id } })}
            className="flex-row overflow-hidden rounded-panel bg-surface active:opacity-85"
        >
            <View style={{ width: 108 }}>
                <Contours fill>
                    <View className="flex-1 items-center justify-center py-5">
                        <PlotBoundary statuses={lines.map((line) => line.status)} size={76} />
                    </View>
                </Contours>
            </View>
            <View className="flex-1 justify-center gap-1 p-4">
                <Text numberOfLines={2} className="text-lg font-sans-bold text-foreground">
                    {file.title}
                </Text>
                <Small>{placeText(file) || describeLand(file)}</Small>
                <ResultLabel {...resultText(result)} />
            </View>
        </Press>
    );
}

const WELCOME_CHECKS = 17;
const WELCOME_DONE = 11;

function Welcome() {
    const { height } = useWindowDimensions();
    const walked = useWalk(useOpened() ? WELCOME_DONE : 0);
    const plot = Array.from({ length: WELCOME_CHECKS }, (_, index): DisplayStatus => (index < walked ? "ok" : "todo"));
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // The steps start to play when they come into view.
    const sheet = useRef(0);
    const how = useRef(Infinity);
    const [seen, setSeen] = useState(false);
    const look = (at: number) => setSeen((before) => before || at + height * 0.6 > sheet.current + how.current);
    // The photo takes what is left, so both buttons are in view on a short phone and the next heading shows on a tall one.
    const photo = Math.max(200, Math.min(440, height - 480));
    return (
        <View className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="w-full max-w-[640px] self-center pb-16"
                scrollEventThrottle={16}
                onScroll={({ nativeEvent }) => {
                    offset.set(nativeEvent.contentOffset.y);
                    look(nativeEvent.contentOffset.y);
                }}
            >
                <Animated.View style={behind}>
                    <Photo name="plot" height={photo} />
                    {/* Laid flat on the grass, like a plan on the ground. */}
                    <View className="absolute inset-x-0 items-center" style={{ top: photo * 0.34 }}>
                        <View style={{ transform: [{ perspective: 500 }, { rotateX: "58deg" }] }}>
                            <PlotBoundary statuses={plot} size={photo * 0.66} />
                        </View>
                    </View>
                </Animated.View>
                <View onLayout={({ nativeEvent: { layout } }) => (sheet.current = layout.y)} className="-mt-7 gap-6 rounded-t-sheet bg-background px-4 pt-6">
                    <View className="gap-2">
                        <Text className="text-lg font-sans-bold text-primary">{t("app.name")}</Text>
                        <Text accessibilityRole="header" aria-level={1} className="text-3xl font-sans-bold text-foreground">
                            {t("app.tagline")}
                        </Text>
                        <Text className="text-base font-sans text-muted-foreground">{t("app.promise")}</Text>
                    </View>
                    <View className="gap-3">
                        <Button label={t("land.start")} onPress={() => router.push("/sign-in")} />
                        <Button kind="secondary" label={t("land.sample")} onPress={() => router.push("/sample")} />
                    </View>
                    {isBackendConfigured ? null : <Notice tone="warning">{t("app.notConfigured")}</Notice>}
                    <View
                        onLayout={({ nativeEvent: { layout } }) => {
                            how.current = layout.y;
                            // On a tall screen the steps are in view without scrolling.
                            look(offset.get());
                        }}
                    >
                        <Section title={t("land.how")}>
                            <Workflow seen={seen} />
                        </Section>
                    </View>
                    <Section title={t("land.read")}>
                        <GuideList slide />
                    </Section>
                </View>
            </ScrollView>
            <PhotoStatusBar />
        </View>
    );
}
