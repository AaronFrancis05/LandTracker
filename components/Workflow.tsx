import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ZoomIn, useReducedMotion } from "react-native-reanimated";

import { Contours } from "@/components/Contours";
import { Mark } from "@/components/Mark";
import { Enter, Fill } from "@/components/motion";
import { PlotBoundary } from "@/components/PlotBoundary";
import { RoundIcon } from "@/components/ui";
import { colors, spacing } from "@/constants/theme";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { useWalk } from "@/lib/useWalk";

const STEPS: TextKey[] = ["land.how1", "land.how2", "land.how3"];
const LAST = STEPS.length - 1;
const STEP_MS = 3200;
const SCENE = 250;

/** Made up: 15 checks, most of them done in the second step. The boundary closes only in the last one. */
const CHECKS = 15;
const DONE = [0, 11, CHECKS];

function Edge({ step }: { step: number }) {
    const done = useWalk(DONE[step] ?? 0, true, 130);
    return <PlotBoundary ground="dark" size={SCENE} statuses={Array.from({ length: CHECKS }, (_, index): DisplayStatus => (index < done ? "ok" : "todo"))} />;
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
            <Contours green>
                <View className="items-center py-6">
                    <View style={styles.scene}>
                        {/* The land is found again when someone goes back to the first step. */}
                        <View style={StyleSheet.absoluteFill}>{seen ? <Edge step={step} /> : null}</View>
                        <Mark key={seen && step === 0 ? "start" : "on"} size={128} findAt={seen && step === 0 ? 250 : undefined} />
                    </View>
                    {step === LAST ? (
                        <Enter entering={ZoomIn.delay(900).duration(260)} style={styles.advocate}>
                            <RoundIcon large icon="scales" />
                        </Enter>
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
                            className={clsx("min-h-14 overflow-hidden rounded-control px-3 py-4", open ? "bg-paper" : "active:bg-soft")}
                        >
                            <View className="flex-row items-center gap-4">
                                <View className={clsx("h-8 w-8 items-center justify-center rounded-full", open ? "bg-primary" : "bg-paper")}>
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

const styles = StyleSheet.create({ scene: { width: SCENE, height: SCENE, alignItems: "center", justifyContent: "center" }, advocate: { position: "absolute", right: spacing[6], top: spacing[6] }, time: { position: "absolute", left: 0, bottom: 0, height: 3, backgroundColor: colors.primary } });
