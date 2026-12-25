import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { Contours } from "@/components/Contours";
import { Land, Mark } from "@/components/Mark";
import { Fill } from "@/components/motion";
import { RoundIcon } from "@/components/ui";
import { MARK } from "@/constants/mark";
import { colors, spacing } from "@/constants/theme";
import { t, type TextKey } from "@/i18n";
import { useWalk } from "@/lib/useWalk";

const STEPS: TextKey[] = ["land.how1", "land.how2", "land.how3"];
const LAST = STEPS.length - 1;
const STEP_MS = 3200;

/** The edge of the land in short stretches, a little outside it. */
const EACH = 5;
const OUT = 1.13;
const [cx, cy] = [MARK.corners[0][0], MARK.corners[1][1]];
const posts = MARK.corners.map(([x, y]) => [cx + (x - cx) * OUT, cy + (y - cy) * OUT] as const);
const stretches = posts.flatMap(([x, y], corner) => {
    const [nextX, nextY] = posts[(corner + 1) % posts.length] ?? [x, y];
    const at = (part: number) => `${(x + (nextX - x) * part).toFixed(2)} ${(y + (nextY - y) * part).toFixed(2)}`;
    return Array.from({ length: EACH }, (_, index) => `M${at((index + 0.12) / EACH)}L${at((index + 0.88) / EACH)}`);
});
/** In the second step most checks are done. The boundary closes only in the last one. */
const WALKED = [0, 14, stretches.length];

function Edge({ step }: { step: number }) {
    const done = useWalk(WALKED[step] ?? 0, true, 110);
    return (
        <Svg width="100%" height="100%" viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            {stretches.map((d, index) => (
                <Path key={d} d={d} stroke={index < done ? colors.onDark : colors.onDarkMuted} strokeWidth={index < done ? 1.8 : 1} strokeOpacity={index < done ? 1 : 0.5} strokeLinecap="round" />
            ))}
            {posts.map(([x, y]) => (
                <Circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill={colors.beacon} />
            ))}
        </Svg>
    );
}

/**
 * How the app works, shown on one piece of land. It plays once, when it comes into view, and stops at the last step.
 * People can press a step to see it again. Nothing moves by itself when the phone asks for less movement.
 */
export function Workflow({ seen }: { seen: boolean }) {
    const still = useReducedMotion();
    const [step, setStep] = useState(0);
    const [plays, setPlays] = useState(true);
    const moving = seen && plays && !still && step < LAST;
    useEffect(() => {
        if (!moving) return;
        const timer = setTimeout(() => setStep(step + 1), STEP_MS);
        return () => clearTimeout(timer);
    }, [moving, step]);
    return (
        <View className="overflow-hidden rounded-panel bg-surface">
            <Contours>
                <View className="items-center pb-5 pt-2">
                    {/* The pin falls again when someone goes back to the first step. */}
                    {seen ? (
                        <Mark key={step === 0 ? "start" : "on"} size={200} dropAt={step === 0 ? 150 : undefined}>
                            <Edge step={step} />
                        </Mark>
                    ) : (
                        <View style={{ width: 200, height: 200 }}>
                            <Land />
                        </View>
                    )}
                    {step === LAST ? (
                        <Animated.View entering={ZoomIn.delay(still ? 0 : 900).duration(260)} style={styles.advocate}>
                            <RoundIcon large icon="scales" />
                        </Animated.View>
                    ) : null}
                </View>
            </Contours>
            <View className="gap-1 p-2">
                {STEPS.map((text, index) => {
                    const open = index === step;
                    return (
                        <Pressable
                            key={text}
                            accessibilityRole="button"
                            accessibilityState={{ selected: open }}
                            onPress={() => {
                                setPlays(false);
                                setStep(index);
                            }}
                            className={clsx("min-h-14 overflow-hidden rounded-control px-3 py-4", open ? "bg-soft" : "active:bg-soft")}
                        >
                            <View className="flex-row items-center gap-4">
                                <View className={clsx("h-8 w-8 items-center justify-center rounded-full", open ? "bg-primary" : "bg-soft")}>
                                    <Text className={clsx("text-sm font-sans-bold", open ? "text-on-primary" : "text-primary")}>{index + 1}</Text>
                                </View>
                                <Text className={clsx("flex-1 text-base text-foreground", open ? "font-sans-semibold" : "font-sans")}>{t(text)}</Text>
                            </View>
                            {open && moving ? <Fill key={step} from={0} to={1} ms={STEP_MS} style={styles.time} /> : null}
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({ advocate: { position: "absolute", right: spacing[6], top: spacing[6] }, time: { position: "absolute", left: 0, bottom: 0, height: 3, backgroundColor: colors.primary } });
