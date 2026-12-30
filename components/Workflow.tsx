import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { CheckCount } from "@/components/LandResult";
import { Contours } from "@/components/Contours";
import { Mark } from "@/components/Mark";
import { Fill } from "@/components/motion";
import { colors } from "@/constants/theme";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

const STEPS: TextKey[] = ["land.how1", "land.how2", "land.how3"];
const LAST = STEPS.length - 1;
const STEP_MS = 3200;

/** Made up: 15 checks, most of them done in the second step. The bar is full only in the last one. */
const CHECKS = 15;
const DONE = [0, 11, CHECKS];

const statusesAt = (step: number) => Array.from({ length: CHECKS }, (_, index): DisplayStatus => (index < (DONE[step] ?? 0) ? "ok" : "todo"));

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
                <View className="gap-2 p-5">
                    <View className="items-center">
                        {/* The land is found again when someone goes back to the first step. */}
                        <Mark key={seen && step === 0 ? "start" : "on"} size={140} findAt={seen && step === 0 ? 250 : undefined} />
                    </View>
                    <CheckCount dark statuses={statusesAt(seen ? step : 0)} />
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
                            className={clsx("min-h-12 overflow-hidden rounded-control px-3 py-3", open ? "bg-paper" : "active:bg-soft")}
                        >
                            <View className="flex-row items-center gap-4">
                                <Text className="min-w-4 text-base font-medium text-primary">{index + 1}</Text>
                                <Text className="flex-1 text-base font-normal text-foreground">{t(text)}</Text>
                            </View>
                            {open && moving ? <Fill key={step} from={0} to={1} ms={STEP_MS} style={styles.time} /> : null}
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({ time: { position: "absolute", left: 0, bottom: 0, height: 2, backgroundColor: colors.primary } });
