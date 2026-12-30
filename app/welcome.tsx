import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Photo } from "@/components/Photo";
import { Outline } from "@/components/market/AerialPhoto";
import { Enter } from "@/components/motion";
import { Workflow } from "@/components/Workflow";
import { Button, LargeText, Notice, PhotoStatusBar, Section, photoMoves } from "@/components/ui";
import { spacing } from "@/constants/theme";
import { t } from "@/i18n";
import type { Point } from "@/lib/market/outline";
import { useOpened } from "@/lib/opened";
import { isBackendConfigured } from "@/lib/supabase";

/** The whole field in assets/photos/plot.webp, from the wall at the back to the edge of the road. The photo is a square, and these are parts of it. */
const FIELD: Point[] = [{ x: 0.05, y: 0.535 }, { x: 0.95, y: 0.53 }, { x: 0.97, y: 0.868 }, { x: 0.03, y: 0.752 }];
const FIELD_MIDDLE = 0.68;

/** The first thing a new person sees: what Ttaka does, and the way in. */
export default function Welcome() {
    const { width, height } = useWindowDimensions();
    const { top, bottom } = useSafeAreaInsets();
    const opened = useOpened();
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // The steps start to play when they come into view.
    const sheet = useRef(0);
    const how = useRef(Infinity);
    const [seen, setSeen] = useState(false);
    const [passed, setPassed] = useState(false);
    const look = (at: number) => setSeen((before) => before || at + height * 0.6 > sheet.current + how.current);
    // The photo takes what is left, so both buttons are in view on a short phone and the next heading shows on a tall one.
    // Never taller than it is wide, or the sides of the field would be cut off.
    const across = Math.min(width, 640);
    const photo = Math.max(200, Math.min(440, across, height - 470));
    const up = Math.min(0, Math.max(photo - across, photo * 0.5 - across * FIELD_MIDDLE));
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
                    <View className="overflow-hidden" style={{ height: photo }}>
                        <View style={{ width: across, height: across, top: up }}>
                            <Photo name="plot" height={across} />
                            {opened ? (
                                <Enter entering={FadeIn.duration(900)} style={StyleSheet.absoluteFill}>
                                    <Outline points={FIELD} width={across} height={across} />
                                </Enter>
                            ) : null}
                        </View>
                    </View>
                </Animated.View>
                <View onLayout={({ nativeEvent: { layout } }) => (sheet.current = layout.y)} className="-mt-7 gap-6 rounded-t-sheet bg-background px-4 pt-6">
                    <View className="gap-2">
                        {/* Already three times the size of the text, so it does not grow and the buttons stay in view. */}
                        <LargeText size="4xl" most={1} accessibilityRole="header" aria-level={1} className="font-semibold text-foreground">
                            {t("app.tagline")}
                        </LargeText>
                        <Text className="text-base font-normal text-muted-foreground">{t("app.promise")}</Text>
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
