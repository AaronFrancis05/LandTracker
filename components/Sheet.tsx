import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SlideInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Enter } from "@/components/motion";
import { Body, Button, Icon, RoundIcon, type Color, type IconName } from "@/components/ui";
import { motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";

interface SheetProps {
    title: string;
    onClose(): void;
    children: ReactNode;
    /** What the main button at the bottom says, in place of "Close". It always closes the sheet. */
    done?: string;
    icon?: IconName;
    iconColor?: Color;
}

/** A small page that comes up from the bottom, to explain one thing or to choose something. Render it only while it is open. */
export function Sheet({ title, onClose, children, done, icon, iconColor }: SheetProps) {
    const still = useReducedMotion();
    const { bottom } = useSafeAreaInsets();
    return (
        <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={still ? "none" : "fade"} onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 justify-end">
                <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} className="absolute inset-0 bg-foreground opacity-50" />
                <Enter entering={SlideInDown.duration(motion.slow)} style={{ maxHeight: "86%" }}>
                    <View accessibilityViewIsModal className="w-full max-w-[640px] shrink self-center rounded-t-sheet bg-background" style={{ paddingBottom: bottom + spacing[4] }}>
                        <ScrollView className="shrink" contentContainerClassName="gap-5 px-5 pb-5 pt-7" keyboardShouldPersistTaps="handled">
                            <View className="flex-row items-center gap-4">
                                {icon ? (
                                    <View className="rounded-full bg-surface p-1">
                                        <RoundIcon icon={icon} color={iconColor} />
                                    </View>
                                ) : null}
                                <Text accessibilityRole="header" className="flex-1 text-xl font-display text-foreground">
                                    {title}
                                </Text>
                            </View>
                            {children}
                        </ScrollView>
                        <View className="px-5">
                            <Button kind={done ? "primary" : "secondary"} label={done ?? t("common.close")} onPress={onClose} />
                        </View>
                    </View>
                </Enter>
            </KeyboardAvoidingView>
        </Modal>
    );
}

interface ExplainProps {
    /** What it means, in a word or two. Screen readers say this for the icon. */
    title: string;
    /** One or two sentences. */
    body: string;
    icon: IconName;
    color?: Color;
    /** More under the sentences. */
    more?: ReactNode;
    /** What is pressed. Without it, the icon in a round button. */
    children?: ReactNode;
}

/** A small sign that says what it means only when someone presses it. */
export function Explain({ title, body, icon, color = "foreground", more, children }: ExplainProps) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityHint={body}
                hitSlop={spacing[1]}
                onPress={() => setOpen(true)}
                className={children ? "active:opacity-60" : "h-12 w-12 items-center justify-center rounded-full bg-surface active:bg-soft"}
            >
                {children ?? <Icon name={icon} color={color} />}
            </Pressable>
            {open ? (
                <Sheet title={title} icon={icon} iconColor={color} onClose={() => setOpen(false)}>
                    <Body>{body}</Body>
                    {more}
                </Sheet>
            ) : null}
        </>
    );
}
