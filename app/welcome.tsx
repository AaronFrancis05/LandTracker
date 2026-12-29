import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Photo } from "@/components/Photo";
import { PlotBoundary } from "@/components/PlotBoundary";
import { Workflow } from "@/components/Workflow";
import { Button, Notice, photoMoves, PhotoStatusBar, Section } from "@/components/ui";
import { spacing } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { useOpened } from "@/lib/opened";
import { isBackendConfigured } from "@/lib/supabase";
import { useWalk } from "@/lib/useWalk";

const WELCOME_CHECKS = 17;
const WELCOME_DONE = 11;

/** The first thing a new person sees: what Ttaka does, and the way in. */
export default function Welcome() {
    const { height } = useWindowDimensions();
    const { top, bottom } = useSafeAreaInsets();
    const walked = useWalk(useOpened() ? WELCOME_DONE : 0);
    const plot = Array.from({ length: WELCOME_CHECKS }, (_, index): DisplayStatus => (index < walked ? "ok" : "todo"));
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // The steps start to play when they come into view.
    const sheet = useRef(0);
    const how = useRef(Infinity);
    const [seen, setSeen] = useState(false);
    const [passed, setPassed] = useState(false);
    const look = (at: number) => setSeen((before) => before || at + height * 0.6 > sheet.current + how.current);
    // The photo takes what is left, so both buttons are in view on a short phone and the next heading shows on a tall one.
    const photo = Math.max(200, Math.min(440, height - 470));
    return (
        <View className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="w-full max-w-[640px] self-center"
                contentContainerStyle={{ paddingBottom: bottom + spacing[8] }}
                scrollEventThrottle={16}
                onScroll={({ nativeEvent }) => {
                    offset.set(nativeEvent.contentOffset.y);
                    look(nativeEvent.contentOffset.y);
                    setPassed(nativeEvent.contentOffset.y > photo - spacing[14]);
                }}
            >
                <Animated.View style={behind}>
                    <Photo name="plot" height={photo} />
                    {/* Laid flat on the grass, like a plan on the ground. */}
                    <View className="absolute inset-x-0 items-center" style={{ top: photo * 0.34 }}>
                        <View style={{ transform: [{ perspective: 500 }, { rotateX: "58deg" }] }}>
                            <PlotBoundary ground="dark" statuses={plot} size={photo * 0.66} />
                        </View>
                    </View>
                </Animated.View>
                <View onLayout={({ nativeEvent: { layout } }) => (sheet.current = layout.y)} className="-mt-7 gap-6 rounded-t-sheet bg-background px-4 pt-6">
                    <View className="gap-2">
                        {/* Already three times the size of the text, so it does not grow and the buttons stay in view. */}
                        <Text accessibilityRole="header" aria-level={1} maxFontSizeMultiplier={1} className="text-4xl font-display text-foreground">
                            {t("app.tagline")}
                        </Text>
                        <Text className="text-base font-sans text-muted-foreground">{t("app.promise")}</Text>
                    </View>
                    <View className="gap-3">
                        <Button label={t("signIn.create")} onPress={() => router.push({ pathname: "/sign-in", params: { start: "new" } })} />
                        <Button kind="secondary" label={t("signIn.title")} onPress={() => router.push("/sign-in")} />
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
                </View>
            </ScrollView>
            {passed ? <View className="absolute inset-x-0 top-0 bg-background" style={{ height: top }} /> : <PhotoStatusBar />}
        </View>
    );
}
