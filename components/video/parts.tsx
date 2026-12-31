import { clsx } from "clsx";
import { StatusBar } from "expo-status-bar";
import { useKeepAwake } from "expo-keep-awake";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Initials } from "@/components/Avatar";
import { Icon, LargeText, type IconName } from "@/components/ui";
import { colors, spacing } from "@/constants/theme";
import { t } from "@/i18n";

const Shade = ({ up, height }: { up?: boolean; height: number }) => (
    <View pointerEvents="none" className={clsx("absolute inset-x-0", up ? "bottom-full" : "top-0")} style={{ height }} aria-hidden>
        <Svg width="100%" height="100%">
            <Defs>
                <LinearGradient id={up ? "up" : "down"} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.shade} stopOpacity={up ? 0 : 0.75} />
                    <Stop offset="1" stopColor={colors.shade} stopOpacity={up ? 1 : 0} />
                </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${up ? "up" : "down"})`} />
        </Svg>
    </View>
);

interface CallPageProps {
    title: string;
    lead?: string;
    live: boolean;
    /** The page with the picture. */
    picture: ReactNode;
    /** Who they wait for, and what has to happen. Hidden as soon as they see each other. */
    waiting?: { name: string; words: string } | null;
    /** What just happened. */
    note?: string | null;
    children: ReactNode;
}

/** The picture fills the page. Words and buttons lie on it, on a dark ground so they can always be read. */
export function CallPage({ title, lead, live, picture, waiting, note, children }: CallPageProps) {
    useKeepAwake();
    const { top, bottom } = useSafeAreaInsets();
    return (
        <View className="flex-1 bg-shade">
            <StatusBar style="light" />
            <View className="flex-1">
                <View style={StyleSheet.absoluteFill}>{picture}</View>
                <Shade height={190} />
                {waiting ? (
                    <View pointerEvents="none" className="absolute inset-0 items-center justify-center gap-5 px-8">
                        <Initials name={waiting.name} size={92} />
                        <Text className="max-w-page text-center text-base font-normal text-on-dark">{waiting.words}</Text>
                    </View>
                ) : null}
                <View className="w-full max-w-page flex-row items-start gap-3 self-center px-4.5" style={{ paddingTop: top + spacing[1.5] }}>
                    <View className="flex-1 gap-0.5">
                        <LargeText accessibilityRole="header" size="xl" most={1.4} className="font-bold text-on-dark">
                            {title}
                        </LargeText>
                        {lead ? <Text className="text-md font-normal text-on-dark">{lead}</Text> : null}
                    </View>
                    {live ? (
                        <View className="rounded-check bg-on-dark/20 px-3 py-1">
                            <Text className="text-sm font-bold text-on-dark">{t("live.now")}</Text>
                        </View>
                    ) : null}
                </View>
            </View>
            <View className="bg-shade">
                <Shade up height={90} />
                <View className="w-full max-w-page gap-5 self-center px-5.5" style={{ paddingBottom: bottom + spacing[4] }}>
                    {note ? (
                        <Text accessibilityLiveRegion="polite" className="text-base font-medium text-on-dark">
                            {note}
                        </Text>
                    ) : null}
                    {children}
                </View>
            </View>
        </View>
    );
}

export const CallButtons = ({ children }: { children: ReactNode }) => <View className="flex-row justify-around">{children}</View>;

export function CallButton({ icon, label, onPress, on, end = false, disabled = false }: { icon: IconName; label: string; onPress(): void; on?: boolean; end?: boolean; disabled?: boolean }) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled, selected: on }}
            disabled={disabled}
            onPress={onPress}
            className={clsx("w-20 items-center gap-1.5 active:opacity-70", disabled && "opacity-40")}
        >
            <View className={clsx("h-15 w-15 items-center justify-center rounded-full", end ? "bg-destructive" : on ? "bg-on-dark" : "bg-on-dark/20")}>
                <Icon name={icon} color={on ? "foreground" : "onDark"} size={27} />
            </View>
            <Text maxFontSizeMultiplier={1.3} className="text-center text-xs font-medium text-on-dark">
                {label}
            </Text>
        </Pressable>
    );
}

/** Something to ask for. It gets a tick when it was shown. */
export const AskChip = ({ label, seen, onPress }: { label: string; seen: boolean; onPress(): void }) => (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: seen }} aria-checked={seen} onPress={onPress} className={clsx("min-h-11 flex-row items-center gap-1.5 rounded-photo px-3.5 py-2 active:opacity-80", seen ? "bg-on-dark/60" : "bg-on-dark/90")}>
        {seen ? <Icon name="check" color="primary" size={17} line={2.8} /> : null}
        <Text maxFontSizeMultiplier={1.4} className="text-md font-semibold text-foreground">
            {label}
        </Text>
    </Pressable>
);
