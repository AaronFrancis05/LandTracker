import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { runOnJS } from "react-native-worklets";

import { Contours } from "@/components/Contours";
import { Mark, Searching } from "@/components/Mark";
import { MARK } from "@/constants/mark";
import { colors, fontSizes, markColors, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { setOpened } from "@/lib/opened";

/** The glass is at the same place and size as in the phone's own splash screen (app.json), so one becomes the other. */
const SIZE = 200;
const SEARCH_AT = 120;
const SEARCH_MS = 1000;
/** The land comes up in the glass just before it rests. */
const FIND_AT = 940;
const LETTERS_AT = 1080;
/** Long enough for the land to be found and the name to be read. */
const LEAST_MS = 2500;
const LEAST_STILL_MS = 700;
const LEAVE_MS = 700;

function Letter({ letter, index, still }: { letter: string; index: number; still: boolean }) {
    const up = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (!still) up.set(withDelay(LETTERS_AT + index * 60, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
    }, [index, still, up]);
    const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.get()) * 64 }] }));
    return <Animated.Text style={[styles.letter, style]}>{letter}</Animated.Text>;
}

function Name({ still, leaving }: { still: boolean; leaving: SharedValue<number> }) {
    const line = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (!still) line.set(withDelay(LETTERS_AT + 420, withTiming(1, { duration: 360 })));
    }, [still, line]);
    const box = useAnimatedStyle(() => ({ opacity: interpolate(leaving.get(), [0, 0.35], [1, 0], "clamp") }));
    const tagline = useAnimatedStyle(() => ({ opacity: line.get() }));
    return (
        <Animated.View style={[styles.name, box]} accessible accessibilityLabel={t("app.name")}>
            {/* The letters come up from behind a line, like something out of the ground. */}
            <View style={styles.letters}>
                {[...t("app.name")].map((letter, index) => (
                    <Letter key={index} letter={letter} index={index} still={still} />
                ))}
            </View>
            <Animated.Text style={[styles.tagline, tagline]}>{t("app.tagline")}</Animated.Text>
        </Animated.View>
    );
}

/** A shared link on the web opens at once. */
const isLink = () => Platform.OS === "web" && window.location.pathname !== "/";

/**
 * The first thing people see. A glass goes over the land, finds a home on its plot, and the name comes up.
 * When the app is ready, the page opens out of the glass.
 */
export function Opening({ ready, hasFonts }: { ready: boolean; hasFonts: boolean }) {
    const still = useReducedMotion();
    const { width, height } = useWindowDimensions();
    const [waited, setWaited] = useState(isLink);
    const [gone, setGone] = useState(false);
    const started = useRef(false);
    const leaving = useSharedValue(0);
    const lines = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        const timer = setTimeout(() => setWaited(true), still ? LEAST_STILL_MS : LEAST_MS);
        if (!still) lines.set(withTiming(1, { duration: LEAST_MS, easing: Easing.out(Easing.cubic) }));
        return () => clearTimeout(timer);
    }, [still, lines]);
    useEffect(() => {
        if (!ready || !waited || started.current) return;
        started.current = true;
        const finish = () => {
            setGone(true);
            setOpened();
        };
        leaving.set(
            withTiming(1, { duration: LEAVE_MS, easing: Easing.inOut(Easing.cubic) }, () => {
                runOnJS(finish)();
            }),
        );
    }, [ready, waited, leaving]);

    // Wide enough to cover the furthest corner from the middle of the glass.
    const reach = Math.hypot(width / 2, height / 2 + SIZE) + SIZE / 4;
    const hills = useAnimatedStyle(() => ({ opacity: lines.get(), transform: [{ scale: 1.14 - lines.get() * 0.14 }] }));
    const drawing = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 + leaving.get() * 0.12 }] }));
    const page = useAnimatedStyle(() => ({ transform: [{ scale: still ? 0 : interpolate(leaving.get(), [0, 0.75], [0, 1], "clamp") }] }));
    const all = useAnimatedStyle(() => ({ opacity: still ? 1 - leaving.get() : interpolate(leaving.get(), [0.72, 1], [1, 0], "clamp") }));
    if (gone) return null;
    return (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ground, all]}>
            <StatusBar style="light" />
            <Animated.View style={[StyleSheet.absoluteFill, hills]}>
                <Contours tall fill green />
            </Animated.View>
            <View style={styles.middle}>
                <Animated.View style={drawing}>
                    <Searching size={SIZE} at={SEARCH_AT} ms={SEARCH_MS}>
                        <Mark size={SIZE} findAt={FIND_AT} />
                    </Searching>
                </Animated.View>
                {hasFonts ? <Name still={still} leaving={leaving} /> : null}
            </View>
            <Animated.View
                style={[styles.page, { width: reach * 2, height: reach * 2, borderRadius: reach, left: width / 2 + SIZE * (MARK.glass.x / 100 - 0.5) - reach, top: height / 2 + SIZE * (MARK.glass.y / 100 - 0.5) - reach }, page]}
            />
        </Animated.View>
    );
}

const [letterSize, letterLine, letterSpace] = fontSizes["3xl"];
const [size, line, space] = fontSizes.base;
const styles = StyleSheet.create({
    ground: { backgroundColor: markColors.deep, overflow: "hidden" },
    page: { position: "absolute", backgroundColor: colors.background },
    middle: { flex: 1, alignItems: "center", justifyContent: "center" },
    name: { position: "absolute", left: spacing[6], right: spacing[6], top: "50%", marginTop: SIZE / 2 + spacing[6], alignItems: "center", gap: spacing[1] },
    letters: { flexDirection: "row", overflow: "hidden" },
    letter: { fontFamily: "sans-bold", fontSize: letterSize, lineHeight: letterLine + spacing[2], letterSpacing: letterSpace, color: colors.onDark },
    tagline: { fontFamily: "sans", fontSize: size, lineHeight: line, letterSpacing: space, color: colors.onDarkMuted, textAlign: "center" },
});
