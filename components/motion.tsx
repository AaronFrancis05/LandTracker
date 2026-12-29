import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, FadeInDown, FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { motion } from "@/constants/theme";

// Every movement here answers a person or shows what changed. All of it stops when the phone asks for less movement.

/** Something that comes in with a movement. Without movement it is given none at all: on Android it could otherwise stay invisible. */
export function Enter({ entering, ...rest }: ComponentProps<typeof Animated.View>) {
    const still = useReducedMotion();
    return <Animated.View {...rest} entering={still ? undefined : entering} />;
}

const LAST_IN_TURN = 5;

/** A card that comes up when a list has loaded, one after the other. The later ones do not keep anyone waiting. */
export const Appear = ({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) => (
    <Enter style={style} entering={FadeInDown.duration(motion.slow).delay(Math.min(index, LAST_IN_TURN) * 60).easing(Easing.out(Easing.cubic))}>
        {children}
    </Enter>
);

/** The next step comes in from the right and the step before from the left. */
export const StepIn = ({ back, children }: { back: boolean; children: ReactNode }) => (
    <Enter entering={(back ? FadeInLeft : FadeInRight).duration(motion.normal).easing(Easing.out(Easing.cubic))}>{children}</Enter>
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
                    scale.set(withTiming(0.97, { duration: 90 }));
                    onPressIn?.(event);
                }}
                onPressOut={(event) => {
                    scale.set(withSpring(1, { damping: 18, stiffness: 320 }));
                    onPressOut?.(event);
                }}
            />
        </Animated.View>
    );
}

/** Turns an arrow over when something opens. */
export function Turn({ on, children }: { on: boolean; children: ReactNode }) {
    const angle = useSharedValue(on ? 180 : 0);
    useEffect(() => angle.set(withTiming(on ? 180 : 0, { duration: motion.normal })), [on, angle]);
    const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
    return <Animated.View style={style}>{children}</Animated.View>;
}

/** A line that grows or shrinks to a part of the width, from 0 to 1. */
export function Fill({ from, to, ms = motion.slow, style }: { from: number; to: number; ms?: number; style: StyleProp<ViewStyle> }) {
    const part = useSharedValue(from);
    useEffect(() => part.set(withTiming(to, { duration: ms, easing: ms > motion.slow ? Easing.linear : Easing.out(Easing.cubic) })), [to, ms, part]);
    const width = useAnimatedStyle(() => ({ width: `${part.get() * 100}%` }));
    return <Animated.View style={[style, width]} />;
}

/** The white tile behind the chosen part of a tray. It slides to the next one, and goes away when no part is chosen. */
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
        const go = (to: number) => (placed.current ? withTiming(to, { duration: motion.normal, easing: Easing.out(Easing.cubic) }) : to);
        x.set(go(place.x));
        width.set(go(place.width));
        placed.current = true;
    }, [place, x, width]);
    const box = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));
    return <Animated.View style={[style, box]} />;
}
