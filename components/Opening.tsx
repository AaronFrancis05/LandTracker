import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { runOnJS } from "react-native-worklets";

import { LogoMark, LogoWord, OpeningLand } from "@/components/Logo";
import { EASE_OUT } from "@/components/motion";
import { Photo } from "@/components/Photo";
import { LargeText } from "@/components/ui";
import { colors, logoColors, motion } from "@/constants/theme";
import { t } from "@/i18n";
import { setOpened } from "@/lib/opened";

/** How far down the logo stands on the page. */
const LOGO_AT = 0.28;
const RISE = 18;
const RISE_MS = 600;
/** The logo has come up and the name can be read. After that nobody is kept waiting. */
const LEAST_MS = 1100;
/** The app is never kept waiting for longer than this, whatever happens to the drawing. */
const MOST_MS = 6000;

/** On the web, which is only for trying things out, a page opens at once. */
const isLink = () => Platform.OS === "web" && window.location.pathname !== "/";

/** The first thing people see: land in Uganda, the logo and what the app is for. It goes as soon as the app is ready. */
export function Opening({ ready, shown }: { ready: boolean; shown: boolean }) {
    const still = useReducedMotion();
    const { width, height } = useWindowDimensions();
    const [waited, setWaited] = useState(isLink);
    const [gone, setGone] = useState(false);
    const leaves = useRef(false);
    const up = useSharedValue(still ? 1 : 0);
    const page = useSharedValue(1);
    useEffect(() => {
        const timer = setTimeout(() => setWaited(true), MOST_MS);
        return () => clearTimeout(timer);
    }, []);
    useEffect(() => {
        if (!shown) return;
        if (!still) up.set(withTiming(1, { duration: RISE_MS, easing: EASE_OUT }));
        const timer = setTimeout(() => setWaited(true), LEAST_MS);
        return () => clearTimeout(timer);
    }, [shown, still, up]);
    useEffect(() => {
        if (!ready || !waited || leaves.current) return;
        leaves.current = true;
        const finish = () => {
            setGone(true);
            setOpened();
        };
        page.set(
            withTiming(0, { duration: motion.slow, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, () => {
                runOnJS(finish)();
            }),
        );
    }, [ready, waited, page]);
    const logo = useAnimatedStyle(() => ({ opacity: up.get(), transform: [{ translateY: (1 - up.get()) * RISE }] }));
    const whole = useAnimatedStyle(() => ({ opacity: page.get() }));
    if (gone) return null;
    return (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.box, whole]}>
            <StatusBar style="light" />
            <Animated.View entering={still ? undefined : FadeIn.duration(motion.slow)} style={StyleSheet.absoluteFill}>
                <Photo name="welcome" height={height} />
                <View style={styles.land}>
                    <OpeningLand width={width} />
                </View>
            </Animated.View>
            <Animated.View accessible accessibilityLabel={`${t("app.name")}. ${t("app.tagline")}`} style={[styles.logo, { top: height * LOGO_AT }, logo]}>
                <LogoMark size={92} dark />
                <View style={styles.word}>
                    <LogoWord size={182} dark />
                </View>
                <LargeText size="2xl" most={1.3} className="text-center font-medium text-on-dark" style={styles.line}>
                    {t("app.opening")}
                </LargeText>
            </Animated.View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    box: { overflow: "hidden", backgroundColor: logoColors.land },
    land: { position: "absolute", left: 0, right: 0, bottom: 0 },
    logo: { position: "absolute", left: 0, right: 0, alignItems: "center" },
    word: { marginTop: 14, marginBottom: 30 },
    line: { textShadowColor: colors.shade, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
});
