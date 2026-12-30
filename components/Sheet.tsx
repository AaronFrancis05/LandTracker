import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { SlideInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EASE_OUT, Enter } from "@/components/motion";
import { Body, Button, Icon, type IconName } from "@/components/ui";
import { motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";

interface SheetProps {
    title: string;
    onClose(): void;
    children: ReactNode;
}

/** Pulled down this far, or this fast, it closes. */
const FAR = 110;
const FAST = 900;

/**
 * A small page that comes up from the bottom, to explain one thing. Render it only while it is open.
 * Never put a field in it: Android does not tell a window like this about the keyboard, which would cover the button.
 */
export function Sheet({ title, onClose, children }: SheetProps) {
    const still = useReducedMotion();
    const { bottom } = useSafeAreaInsets();
    const down = useSharedValue(0);
    const moved = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
    // Only the top can be pulled, so the words under it still scroll.
    const pull = Gesture.Pan()
        .activeOffsetY(8)
        .onUpdate((event) => down.set(Math.max(0, event.translationY)))
        .onEnd((event) => {
            if (event.translationY > FAR || event.velocityY > FAST) {
                down.set(withTiming(900, { duration: motion.normal, easing: EASE_OUT }));
                scheduleOnRN(onClose);
            } else down.set(withSpring(0, { damping: 22, stiffness: 260 }));
        });
    return (
        <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={still ? "none" : "fade"} onRequestClose={onClose}>
            <GestureHandlerRootView style={{ flex: 1 }}>
                <View className="flex-1 justify-end">
                    <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} className="absolute inset-0 bg-foreground opacity-50" />
                    <Enter entering={SlideInDown.duration(motion.slow).easing(EASE_OUT)} style={{ maxHeight: "86%" }}>
                        <Animated.View style={[{ flexShrink: 1 }, moved]}>
                            <View accessibilityViewIsModal className="w-full max-w-[640px] shrink self-center rounded-t-sheet bg-background" style={{ paddingBottom: bottom + spacing[4] }}>
                                <GestureDetector gesture={pull}>
                                    <View className="gap-4 px-4 pb-4 pt-3">
                                        <View className="h-1 w-10 self-center rounded-full bg-control opacity-50" />
                                        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
                                            {title}
                                        </Text>
                                    </View>
                                </GestureDetector>
                                <ScrollView className="shrink" contentContainerClassName="gap-5 px-4 pb-5 pt-1" keyboardShouldPersistTaps="handled">
                                    {children}
                                </ScrollView>
                                <View className="px-4 pt-2">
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

interface ExplainProps {
    /** What it means, in a word or two. Screen readers say this for the icon. */
    title: string;
    /** One or two sentences. */
    body: string;
    icon: IconName;
    /** More under the sentences. */
    more?: ReactNode;
    /** What is pressed. Without it, the icon by itself. */
    children?: ReactNode;
}

/** A small sign that says what it means only when someone presses it. */
export function Explain({ title, body, icon, more, children }: ExplainProps) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityHint={body}
                hitSlop={spacing[1]}
                onPress={() => setOpen(true)}
                className={children ? "active:opacity-60" : "h-12 w-12 items-center justify-center rounded-full active:bg-soft"}
            >
                {children ?? <Icon name={icon} />}
            </Pressable>
            {open ? (
                <Sheet title={title} onClose={() => setOpen(false)}>
                    <Body>{body}</Body>
                    {more}
                </Sheet>
            ) : null}
        </>
    );
}
