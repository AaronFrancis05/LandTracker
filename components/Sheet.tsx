import type { ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { SlideInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EASE_OUT, Enter } from "@/components/motion";
import { Button, Title } from "@/components/ui";
import { colors, motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";

interface SheetProps {
    title: string;
    /** One soft line under the title. */
    lead?: string;
    onClose(): void;
    children: ReactNode;
}

/** Pulled down this far, or this fast, it closes. */
const FAR = 110;
const FAST = 900;

/**
 * A small page that comes up from the bottom, for a short choice. Render it only while it is open.
 * Never put a field in it: Android does not tell a window like this about the keyboard, which would cover the button.
 */
export function Sheet({ title, lead, onClose, children }: SheetProps) {
    const still = useReducedMotion();
    const { bottom } = useSafeAreaInsets();
    const down = useSharedValue(0);
    const moved = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
    // Only the top can be pulled, so what is under it still scrolls.
    const pull = Gesture.Pan()
        .activeOffsetY(8)
        .onUpdate((event) => down.set(Math.max(0, event.translationY)))
        .onEnd((event) => {
            if (event.translationY > FAR || event.velocityY > FAST) {
                down.set(withTiming(900, { duration: motion.sheetOut, easing: EASE_OUT }));
                scheduleOnRN(onClose);
            } else down.set(withTiming(0, { duration: motion.normal, easing: EASE_OUT }));
        });
    return (
        <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={still ? "none" : "fade"} onRequestClose={onClose}>
            <GestureHandlerRootView style={styles.whole}>
                <View className="flex-1 justify-end">
                    <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} style={[StyleSheet.absoluteFill, styles.dim]} />
                    <Enter entering={SlideInDown.duration(motion.sheetIn).easing(EASE_OUT)} style={styles.high}>
                        <Animated.View style={[styles.shrink, moved]}>
                            <View accessibilityViewIsModal className="w-full max-w-page shrink self-center rounded-t-modal bg-background" style={{ paddingBottom: bottom + spacing[4] }}>
                                <GestureDetector gesture={pull}>
                                    <View className="gap-4.5 px-5.5 pb-4 pt-3">
                                        <View className="h-[5px] w-10.5 self-center rounded-full bg-handle" />
                                        <Title size="2xl" lead={lead}>
                                            {title}
                                        </Title>
                                    </View>
                                </GestureDetector>
                                <ScrollView className="shrink" contentContainerClassName="gap-3 px-5.5 pb-4" keyboardShouldPersistTaps="handled">
                                    {children}
                                </ScrollView>
                                <View className="px-5.5">
                                    <Button kind="secondary" label={t("common.close")} onPress={onClose} />
                                </View>
                            </View>
                        </Animated.View>
                    </Enter>
                </View>
            </GestureHandlerRootView>
        </Modal>
    );
}

const styles = StyleSheet.create({ whole: { flex: 1 }, high: { maxHeight: "88%" }, shrink: { flexShrink: 1 }, dim: { backgroundColor: colors.shade, opacity: 0.5 } });

/** An iPhone opens the camera or another window only after the sheet has gone. */
export const sheetGone = () => (Platform.OS === "ios" ? new Promise<void>((done) => setTimeout(done, motion.slow + motion.normal)) : Promise.resolve());
