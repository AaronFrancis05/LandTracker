import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { EASE_OUT } from "@/components/motion";
import { colors, motion } from "@/constants/theme";
import { t } from "@/i18n";
import { formatUgxShort } from "@/lib/format";
import { LAST_STOP, PRICE_STOPS } from "@/lib/market/filters";

const KNOB = 30;

interface Props {
    /** Stops, see PRICE_STOPS. */
    low: number;
    high: number;
    onChange(end: "low" | "high", stop: number): void;
}

/** A line with two knobs for the lowest and the highest price. The two fields under it say the same in numbers. */
export function PriceLine({ low, high, onChange }: Props) {
    const [width, setWidth] = useState(0);
    const left = useSharedValue(0);
    const right = useSharedValue(0);
    const green = useAnimatedStyle(() => ({ left: left.get() + KNOB / 2, width: Math.max(0, right.get() - left.get()) }));
    const knob = { width, left, right, onChange };
    return (
        // Its own root, because a page that slides up is not always inside the one of the app.
        <GestureHandlerRootView style={styles.root}>
            <View className="h-9 justify-center" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width - KNOB)}>
                <View className="h-[7px] rounded bg-track" />
                <Animated.View style={[styles.green, green]} />
                {width > 0 ? (
                    <>
                        <Knob {...knob} end="low" stop={low} other={high} />
                        <Knob {...knob} end="high" stop={high} other={low} />
                    </>
                ) : null}
            </View>
        </GestureHandlerRootView>
    );
}

interface KnobProps {
    end: "low" | "high";
    stop: number;
    other: number;
    width: number;
    left: SharedValue<number>;
    right: SharedValue<number>;
    onChange(end: "low" | "high", stop: number): void;
}

function Knob({ end, stop, other, width, left, right, onChange }: KnobProps) {
    const isLow = end === "low";
    const at = isLow ? left : right;
    const step = width / LAST_STOP;
    const start = useSharedValue(0);
    const shown = useSharedValue(stop);
    const held = useSharedValue(false);
    // The two knobs never pass each other.
    const from = isLow ? 0 : other + 1;
    const to = isLow ? other - 1 : LAST_STOP;
    useEffect(() => {
        shown.set(stop);
        if (!held.get()) at.set(stop * step);
    }, [at, held, shown, step, stop]);
    const slide = Gesture.Pan()
        .hitSlop(10)
        .activeOffsetX([-4, 4])
        .failOffsetY([-14, 14])
        .onStart(() => {
            held.set(true);
            start.set(at.get());
        })
        .onUpdate((event) => {
            const next = Math.min(to * step, Math.max(from * step, start.get() + event.translationX));
            at.set(next);
            const near = Math.round(next / step);
            // Once for each stop that is passed, not for each move.
            if (near !== shown.get()) {
                shown.set(near);
                scheduleOnRN(onChange, end, near);
            }
        })
        .onFinalize(() => {
            if (!held.get()) return;
            held.set(false);
            at.set(withTiming(shown.get() * step, { duration: motion.quick, easing: EASE_OUT }));
        });
    const place = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() }] }));
    const move = (by: number) => {
        const next = stop + by;
        if (next >= from && next <= to) onChange(end, next);
    };
    return (
        <GestureDetector gesture={slide}>
            <Animated.View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={t(isLow ? "find.lowest" : "find.highest")}
                accessibilityValue={{ text: stop === (isLow ? 0 : LAST_STOP) ? t("find.any") : formatUgxShort(PRICE_STOPS[stop] ?? 0) }}
                accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                onAccessibilityAction={({ nativeEvent }) => move(nativeEvent.actionName === "increment" ? 1 : -1)}
                style={[styles.knob, place]}
            />
        </GestureDetector>
    );
}

const styles = StyleSheet.create({
    root: { flexGrow: 0 },
    green: { position: "absolute", height: 7, backgroundColor: colors.primary },
    knob: { position: "absolute", left: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 3, borderColor: colors.primary, backgroundColor: colors.paper },
});
