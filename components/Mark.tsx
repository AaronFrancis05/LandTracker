import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { Contours } from "@/components/Contours";
import { MARK } from "@/constants/mark";
import { markColors } from "@/constants/theme";

const { glass, handle, furrow } = MARK;
/** What is inside the ring, as part of the 100 by 100 square. */
const [left, top, across] = [glass.x - glass.r, glass.y - glass.r, glass.r * 2];
const INSIDE = `${left} ${top} ${across} ${across}`;

const Drawing = ({ box = "0 0 100 100", children }: { box?: string; children: ReactNode }) => (
    <Svg width="100%" height="100%" viewBox={box}>
        {children}
    </Svg>
);

/** 0: nothing in the glass. 1: the land and the house stand there. */
function useFound(at: number | undefined): SharedValue<number>[] {
    const still = useReducedMotion();
    const start = at === undefined || still ? 1 : 0;
    const land = useSharedValue(start);
    const house = useSharedValue(start);
    useEffect(() => {
        if (at === undefined || still) return;
        land.set(withDelay(at, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
        house.set(withDelay(at + 220, withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.3)) })));
    }, [at, still, land, house]);
    return [land, house];
}

interface MarkProps {
    size: number;
    /** The land and the house come up in the glass, this many milliseconds from now. Without it they are there. */
    findAt?: number;
}

/** The mark of the app. Decorative: the name of the app is always beside it or said for it. */
export function Mark({ size, findAt }: MarkProps) {
    const [land, house] = useFound(findAt) as [SharedValue<number>, SharedValue<number>];
    const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - land.get()) * size * 0.35 }] }));
    const stand = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - house.get()) * size * 0.55 }] }));
    return (
        <View style={{ width: size, height: size }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <View style={StyleSheet.absoluteFill}>
                <Drawing>
                    <Path d={handle.d} stroke={markColors.ring} strokeWidth={handle.width} strokeLinecap="round" />
                </Drawing>
            </View>
            <View style={styles.inside}>
                <Animated.View style={[StyleSheet.absoluteFill, rise]}>
                    <Drawing box={INSIDE}>
                        <Path d={MARK.back} fill={markColors.back} />
                    </Drawing>
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, stand]}>
                    <Drawing box={INSIDE}>
                        <Path d={MARK.house} fill={markColors.house} stroke={markColors.house} strokeWidth={MARK.houseEdge} strokeLinejoin="round" />
                        <Path d={MARK.door} fill={markColors.sky} />
                    </Drawing>
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, rise]}>
                    <Drawing box={INSIDE}>
                        <Path d={MARK.front} fill={markColors.front} />
                        <Path d={furrow.d} stroke={markColors.back} strokeWidth={furrow.width} fill="none" />
                    </Drawing>
                </Animated.View>
            </View>
            <View style={StyleSheet.absoluteFill}>
                <Drawing>
                    <Circle cx={glass.x} cy={glass.y} r={glass.r} fill="none" stroke={markColors.ring} strokeWidth={glass.ring} />
                </Drawing>
            </View>
        </View>
    );
}

/** Moves the glass over the ground, as someone does who is looking for something, and brings it to rest. */
export function Searching({ size, at, ms, children }: { size: number; at: number; ms: number; children: ReactNode }) {
    const still = useReducedMotion();
    const way = useSharedValue(0);
    useEffect(() => {
        if (!still) way.set(withDelay(at, withTiming(1, { duration: ms, easing: Easing.inOut(Easing.quad) })));
    }, [at, ms, still, way]);
    const style = useAnimatedStyle(() => ({
        transform: [
            { translateX: interpolate(way.get(), [0, 0.3, 0.7, 1], [0, -0.3, 0.26, 0]) * size },
            { translateY: interpolate(way.get(), [0, 0.3, 0.7, 1], [0, -0.16, 0.14, 0]) * size },
            { rotate: `${interpolate(way.get(), [0, 0.3, 0.7, 1], [0, -9, 7, 0])}deg` },
        ],
    }));
    return <Animated.View style={style}>{children}</Animated.View>;
}

/** The glass goes over the ground while people wait. It stands still when the phone asks for less movement. */
export function MarkWaiting({ size }: { size: number }) {
    const still = useReducedMotion();
    const turn = useSharedValue(0);
    useEffect(() => {
        if (still) return;
        turn.set(withRepeat(withSequence(withTiming(1, { duration: 1700, easing: Easing.linear }), withTiming(0, { duration: 0 })), -1));
        return () => cancelAnimation(turn);
    }, [still, turn]);
    const style = useAnimatedStyle(() => {
        const angle = turn.get() * 2 * Math.PI;
        return { transform: [{ translateX: still ? 0 : Math.cos(angle) * size * 0.09 }, { translateY: still ? 0 : Math.sin(angle) * size * 0.09 }] };
    });
    return (
        <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>
            <Contours fill green>
                <View style={styles.middle}>
                    <Animated.View style={style}>
                        <Mark size={size * 0.62} />
                    </Animated.View>
                </View>
            </Contours>
        </View>
    );
}

const styles = StyleSheet.create({
    inside: { position: "absolute", left: `${left}%`, top: `${top}%`, width: `${across}%`, height: `${across}%`, borderRadius: 999, overflow: "hidden", backgroundColor: markColors.sky },
    middle: { flex: 1, alignItems: "center", justifyContent: "center" },
});
