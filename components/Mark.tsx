import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from "react-native-svg";

import { MARK } from "@/constants/mark";
import { markColors } from "@/constants/theme";

const { foot, hole } = MARK;
const FOOT = `${foot.x}% ${foot.y}%`;

const Shade = ({ id, colors: [from, to], turned = false }: { id: string; colors: readonly [string, string]; turned?: boolean }) => (
    <LinearGradient id={id} x1="0" y1="0" x2={turned ? "1" : "0"} y2="1">
        <Stop offset="0" stopColor={from} />
        <Stop offset="1" stopColor={to} />
    </LinearGradient>
);

const Layer = ({ children }: { children: ReactNode }) => (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
        {children}
    </Svg>
);

/** The piece of land with its two fields, without the pin. */
export const Land = () => (
    <Layer>
        <Defs>
            <Shade id="grass" colors={markColors.grass} turned />
            <Shade id="field" colors={markColors.field} />
        </Defs>
        <Path d={MARK.side} fill={markColors.side} />
        <Path d={MARK.top} fill="url(#grass)" />
        <Path d={MARK.field} fill="url(#field)" />
    </Layer>
);

const Pin = () => (
    <Layer>
        <Defs>
            <Shade id="pin" colors={markColors.pin} />
        </Defs>
        <Path d={MARK.pin} fill="url(#pin)" />
        <Circle cx={hole.x} cy={hole.y} r={hole.r} fill={markColors.hole} />
    </Layer>
);

const DROP_MS = 460;

/** 0 is high above the land, 1 stands on it. Falls, gives way a little, and stands. */
function useDrop(at: number, drop: boolean): SharedValue<number> {
    const still = useReducedMotion();
    const place = useSharedValue(drop && !still ? 0 : 1);
    useEffect(() => {
        if (drop && !still) place.set(withDelay(at, withTiming(1, { duration: DROP_MS, easing: Easing.in(Easing.quad) })));
    }, [at, drop, still, place]);
    return place;
}

/** Follows the drop: the pin is pressed together when it lands and stands up again. */
function useSquash(at: number, drop: boolean): SharedValue<number> {
    const still = useReducedMotion();
    const squash = useSharedValue(0);
    useEffect(() => {
        if (!drop || still) return;
        squash.set(
            withDelay(
                at + DROP_MS,
                withSequence(withTiming(1, { duration: 80 }), withTiming(-0.45, { duration: 170, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 180, easing: Easing.inOut(Easing.quad) })),
            ),
        );
    }, [at, drop, still, squash]);
    return squash;
}

interface MarkProps {
    size: number;
    /** Lets the pin fall on the land, this many milliseconds from now. Without it the pin stands there. */
    dropAt?: number;
    /** Drawn on the land, under the pin. */
    children?: ReactNode;
}

/** The mark of the app: a pin on a piece of land. Decorative, the name of the app is always beside it or said for it. */
export function Mark({ size, dropAt, children }: MarkProps) {
    const drops = dropAt !== undefined;
    const place = useDrop(dropAt ?? 0, drops);
    const squash = useSquash(dropAt ?? 0, drops);
    const wave = useSharedValue(0);
    const still = useReducedMotion();
    useEffect(() => {
        if (drops && !still) wave.set(withDelay(dropAt + DROP_MS, withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })));
    }, [drops, dropAt, still, wave]);
    const land = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, squash.get()) * size * 0.022 }] }));
    const pin = useAnimatedStyle(() => ({
        opacity: interpolate(place.get(), [0, 0.12], [0, 1], "clamp"),
        transform: [{ translateY: (place.get() - 1) * size * 1.3 }, { scaleX: 1 + squash.get() * 0.12 }, { scaleY: 1 - squash.get() * 0.16 }],
    }));
    const shadow = useAnimatedStyle(() => ({ opacity: place.get() * 0.4, transform: [{ scale: 0.4 + place.get() * 0.6 }] }));
    const ring = useAnimatedStyle(() => ({ opacity: wave.get() === 0 ? 0 : (1 - wave.get()) * 0.9, transform: [{ scale: 0.3 + wave.get() * 0.7 }] }));
    return (
        <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Animated.View style={[StyleSheet.absoluteFill, land]}>
                <Land />
                {children}
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, styles.foot, ring]}>
                <Layer>
                    <Ellipse cx={foot.x} cy={foot.y} rx={26} ry={13} fill="none" stroke={markColors.pin[0]} strokeWidth={1.6} />
                </Layer>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, styles.foot, shadow]}>
                <Layer>
                    <Ellipse cx={foot.x} cy={foot.y + 0.6} rx={8.5} ry={4} fill={markColors.shadow} />
                </Layer>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, styles.foot, pin]}>
                <Pin />
            </Animated.View>
        </View>
    );
}

/** The pin hops on the land while people wait. It stands still when the phone asks for less movement. */
export function MarkWaiting({ size }: { size: number }) {
    const still = useReducedMotion();
    const hop = useSharedValue(0);
    useEffect(() => {
        if (still) return;
        hop.set(withRepeat(withSequence(withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 340, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 120 })), -1));
        return () => cancelAnimation(hop);
    }, [still, hop]);
    const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.get() * size * 0.16 }] }));
    const shadow = useAnimatedStyle(() => ({ opacity: 0.4 - hop.get() * 0.2, transform: [{ scale: 1 - hop.get() * 0.35 }] }));
    return (
        <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Land />
            <Animated.View style={[StyleSheet.absoluteFill, styles.foot, shadow]}>
                <Layer>
                    <Ellipse cx={foot.x} cy={foot.y + 0.6} rx={8.5} ry={4} fill={markColors.shadow} />
                </Layer>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, pin]}>
                <Pin />
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({ foot: { transformOrigin: FOOT } });
