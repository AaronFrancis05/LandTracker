import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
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
const LEAST_STILL_MS = 1700;
const LEAVE_MS = 700;
/** Where the opened circle covers the whole screen. */
const COVERED = 0.75;

/** The phone is busy while the app starts. The story begins when this many pictures in a row come without a long wait. */
const CALM_FRAMES = 3;
const CALM_GAP_MS = 120;
const CALM_AT_MOST_MS = 1500;

/** The app is never kept waiting for longer than this, whatever happens to the drawing. */
const MOST_MS = 7000;

function Letter({ letter, index, still, play }: { letter: string; index: number; still: boolean; play: boolean }) {
    const up = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (!still && play) up.set(withDelay(LETTERS_AT + index * 60, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
    }, [index, still, play, up]);
    const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.get()) * 76 }] }));
    return <Animated.Text style={[styles.letter, style]}>{letter}</Animated.Text>;
}

function Name({ still, play, leaving }: { still: boolean; play: boolean; leaving: SharedValue<number> }) {
    const line = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (!still && play) line.set(withDelay(LETTERS_AT + 420, withTiming(1, { duration: 360 })));
    }, [still, play, line]);
    const box = useAnimatedStyle(() => ({ opacity: interpolate(leaving.get(), [0, 0.35], [1, 0], "clamp") }));
    const tagline = useAnimatedStyle(() => ({ opacity: line.get() }));
    return (
        <Animated.View style={[styles.name, box]} accessible accessibilityLabel={t("app.name")}>
            {/* The letters come up from behind a line, like something out of the ground. */}
            <View style={styles.letters}>
                {[...t("app.name")].map((letter, index) => (
                    <Letter key={index} letter={letter} index={index} still={still} play={play} />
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
export function Opening({ ready, shown }: { ready: boolean; shown: boolean }) {
    const still = useReducedMotion();
    const { width, height } = useWindowDimensions();
    const [waited, setWaited] = useState(isLink);
    const [gone, setGone] = useState(false);
    const started = useRef(false);
    // Our first picture can take a slow phone a second or more. Started before that, the story would be over when people see it.
    const [play, setPlay] = useState(false);
    const calm = useSharedValue(0);
    const frames = useFrameCallback(({ timeSincePreviousFrame: gap }) => {
        calm.set(gap !== null && gap < CALM_GAP_MS ? calm.get() + 1 : 0);
        if (calm.get() === CALM_FRAMES) runOnJS(setPlay)(true);
    }, false);
    useEffect(() => {
        if (!shown || play) return;
        frames.setActive(true);
        const timer = setTimeout(() => setPlay(true), CALM_AT_MOST_MS);
        return () => {
            clearTimeout(timer);
            frames.setActive(false);
        };
    }, [shown, play, frames]);
    const leaving = useSharedValue(0);
    const lines = useSharedValue(still ? 1 : 0);
    // It runs apart from the rest of the app, which is busy while it starts, so the story is always told to its end before the page opens.
    const clock = useSharedValue(0);
    useEffect(() => {
        const timer = setTimeout(() => setWaited(true), MOST_MS);
        return () => clearTimeout(timer);
    }, []);
    useEffect(() => {
        if (!play) return;
        clock.set(
            withTiming(1, { duration: still ? LEAST_STILL_MS : LEAST_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, () => {
                runOnJS(setWaited)(true);
            }),
        );
        if (!still) lines.set(withTiming(1, { duration: LEAST_MS, easing: Easing.out(Easing.cubic) }));
    }, [still, play, lines, clock]);
    useEffect(() => {
        if (!ready || !waited || started.current) return;
        started.current = true;
        const finish = () => {
            setGone(true);
            setOpened();
        };
        leaving.set(
            withTiming(1, { duration: LEAVE_MS, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never }, () => {
                runOnJS(finish)();
            }),
        );
    }, [ready, waited, leaving]);

    // Wide enough to cover the furthest corner from the middle of the glass.
    const reach = Math.hypot(width / 2, height / 2 + SIZE) + SIZE / 4;
    const hills = useAnimatedStyle(() => ({ opacity: lines.get(), transform: [{ scale: 1.14 - lines.get() * 0.14 }] }));
    const drawing = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 + leaving.get() * 0.12 }] }));
    const page = useAnimatedStyle(() => ({ transform: [{ scale: still ? 0 : interpolate(leaving.get(), [0, COVERED], [0, 1], "clamp") }], opacity: interpolate(leaving.get(), [COVERED, 1], [1, 0], "clamp") }));
    // Android fades every layer by itself. Under a fading circle the glass would shine through again, so it goes as soon as it is covered.
    const story = useAnimatedStyle(() => ({ opacity: still ? 1 - leaving.get() : leaving.get() < COVERED ? 1 : 0 }));
    if (gone) return null;
    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.box]}>
            <StatusBar style="light" />
            <Animated.View style={[StyleSheet.absoluteFill, styles.ground, story]}>
                <Animated.View style={[StyleSheet.absoluteFill, hills]}>
                    <Contours whole />
                </Animated.View>
                <Animated.View style={[styles.middle, StyleSheet.absoluteFill, drawing]}>
                    <Searching size={SIZE} at={SEARCH_AT} ms={SEARCH_MS} play={play}>
                        <Mark size={SIZE} findAt={FIND_AT} play={play} />
                    </Searching>
                </Animated.View>
                <Name still={still} play={play} leaving={leaving} />
            </Animated.View>
            <Animated.View
                style={[styles.page, { width: reach * 2, height: reach * 2, borderRadius: reach, left: width / 2 + SIZE * (MARK.glass.x / 100 - 0.5) - reach, top: height / 2 + SIZE * (MARK.glass.y / 100 - 0.5) - reach }, page]}
            />
        </View>
    );
}

const [letterSize, letterLine, letterSpace] = fontSizes["4xl"];
const [size, line, space] = fontSizes.base;
const styles = StyleSheet.create({
    box: { overflow: "hidden" },
    ground: { backgroundColor: markColors.deep },
    page: { position: "absolute", backgroundColor: colors.background },
    middle: { flex: 1, alignItems: "center", justifyContent: "center" },
    name: { position: "absolute", left: spacing[6], right: spacing[6], top: "50%", marginTop: SIZE / 2 + spacing[10], alignItems: "center", gap: spacing[1] },
    letters: { flexDirection: "row", overflow: "hidden" },
    letter: { fontWeight: "600", fontSize: letterSize, lineHeight: letterLine + spacing[2], letterSpacing: letterSpace, color: colors.onDark },
    tagline: { fontSize: size, lineHeight: line, letterSpacing: space, color: colors.onDarkMuted, textAlign: "center" },
});
