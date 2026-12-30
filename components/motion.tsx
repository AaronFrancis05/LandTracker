import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { motion } from "@/constants/theme";

/** Starts at once and comes to rest softly. For everything that comes in or answers a finger. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

// Every movement here answers a person or shows what changed. All of it stops when the phone asks for less movement.

/** Something that comes in with a movement. Without movement it is given none at all: on Android it could otherwise stay invisible. */
export function Enter({ entering, ...rest }: ComponentProps<typeof Animated.View>) {
    const still = useReducedMotion();
    return <Animated.View {...rest} entering={still ? undefined : entering} />;
}

/** The next step comes in from the right and the step before from the left. */
export const StepIn = ({ back, children }: { back: boolean; children: ReactNode }) => (
    <Enter entering={(back ? FadeInLeft : FadeInRight).duration(motion.normal).easing(EASE_OUT)}>{children}</Enter>
);

/** Something large that is pressed, a button or a card. It gives way a little under the finger. */
export function Press({ onPressIn, onPressOut, ...rest }: ComponentProps<typeof Pressable>) {
    const scale = useSharedValue(1);
    const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
    return (
        <Animated.View style={style}>
            <Pressable
                {...rest}
                onPressIn={(event) => {
                    scale.set(withTiming(0.97, { duration: motion.quick, easing: EASE_OUT }));
                    onPressIn?.(event);
                }}
                onPressOut={(event) => {
                    scale.set(withTiming(1, { duration: motion.quick, easing: EASE_OUT }));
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

/** A line that grows or shrinks to a part of the width, from 0 to 1. */
export function Fill({ from, to, ms = motion.slow, style, children }: { from: number; to: number; ms?: number; style: StyleProp<ViewStyle>; children?: ReactNode }) {
    const part = useSharedValue(from);
    useEffect(() => part.set(withTiming(to, { duration: ms, easing: ms > motion.slow ? Easing.linear : EASE_OUT })), [to, ms, part]);
    const width = useAnimatedStyle(() => ({ width: `${part.get() * 100}%` }));
    return <Animated.View style={[style, width]}>{children}</Animated.View>;
}

/** The tile behind the chosen part of a tray. It slides to the next one, and goes away when no part is chosen. */
export function Slider({ place, style }: { place?: { x: number; width: number }; style: StyleProp<ViewStyle> }) {
    const x = useSharedValue(0);
    const width = useSharedValue(0);
    // It is simply there the first time, and slides after that.
    const placed = useRef(false);
    useEffect(() => {
        if (!place) {
            width.set(0);
            placed.current = false;
            return;
        }
        const go = (to: number) => (placed.current ? withTiming(to, { duration: motion.normal, easing: EASE_OUT }) : to);
        x.set(go(place.x));
        width.set(go(place.width));
        placed.current = true;
    }, [place, x, width]);
    const box = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));
    return <Animated.View style={[style, box]} />;
}
