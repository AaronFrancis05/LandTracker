import { useEffect, type ComponentProps, type ReactNode } from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { colors, curves, motion } from "@/constants/theme";

/** Starts at once and comes to rest softly. For everything that comes in or answers a finger. */
export const EASE_OUT = Easing.bezier(...curves.out);
/** From one place to another, such as the line of progress. */
export const EASE_MOVE = Easing.bezier(...curves.move);

// Every movement here answers a person or shows what changed. All of it stops when the phone asks for less movement.

/** Something that comes in with a movement. Without movement it is given none at all: on Android it could otherwise stay invisible. */
export function Enter({ entering, ...rest }: ComponentProps<typeof Animated.View>) {
    const still = useReducedMotion();
    return <Animated.View {...rest} entering={still ? undefined : entering} />;
}

/** The next question comes in from the right and the one before from the left. */
export const StepIn = ({ back, children }: { back: boolean; children: ReactNode }) => (
    <Enter entering={(back ? FadeInLeft : FadeInRight).duration(motion.step).easing(EASE_OUT)}>{children}</Enter>
);

/** Something large that is pressed, a button or a card. It gives way a little under the finger. `outer` is for its place on the page. */
export function Press({ onPressIn, onPressOut, outer, ...rest }: ComponentProps<typeof Pressable> & { outer?: StyleProp<ViewStyle> }) {
    const scale = useSharedValue(1);
    const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
    return (
        <Animated.View style={[outer, style]}>
            <Pressable
                {...rest}
                onPressIn={(event) => {
                    scale.set(withTiming(0.98, { duration: motion.press, easing: EASE_OUT }));
                    onPressIn?.(event);
                }}
                onPressOut={(event) => {
                    scale.set(withTiming(1, { duration: motion.press, easing: EASE_OUT }));
                    onPressOut?.(event);
                }}
            />
        </Animated.View>
    );
}

/** Turns an arrow over when something opens. */
export function Turn({ on, children }: { on: boolean; children: ReactNode }) {
    const angle = useSharedValue(on ? 180 : 0);
    useEffect(() => angle.set(withTiming(on ? 180 : 0, { duration: motion.normal, easing: EASE_OUT })), [on, angle]);
    const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
    return <Animated.View style={style}>{children}</Animated.View>;
}

/** The green part of a line, from 0 to 1. The line around it has to hide what is outside. Only its place moves, so it stays smooth on a slow phone. */
export function Fill({ from, to, ms = motion.progress, color = "primary" }: { from: number; to: number; ms?: number; color?: keyof typeof colors }) {
    const part = useSharedValue(from);
    useEffect(() => part.set(withTiming(to, { duration: ms, easing: EASE_MOVE })), [to, ms, part]);
    const place = useAnimatedStyle(() => ({ transform: [{ translateX: `${(part.get() - 1) * 100}%` }] }));
    return <Animated.View style={[styles.fill, { backgroundColor: colors[color] }, place]} />;
}

/** The knob of a switch. */
export function Knob({ on, by, style }: { on: boolean; /** How far it goes. */ by: number; style: StyleProp<ViewStyle> }) {
    const x = useSharedValue(on ? by : 0);
    useEffect(() => x.set(withTiming(on ? by : 0, { duration: motion.quick, easing: EASE_OUT })), [on, by, x]);
    const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
    return <Animated.View style={[style, place]} />;
}

const styles = StyleSheet.create({ fill: { position: "absolute", left: 0, top: 0, bottom: 0, width: "100%", borderRadius: 4 } });
