import { clsx } from "clsx";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

import { Enter, Fill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Icon, SignIcon, type IconName, type Sign } from "@/components/ui/icon";
import { Body, LargeText } from "@/components/ui/text";
import { colors, motion } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

/** A small sign and a few dark words. Only a danger is red. */
export const StatusLine = ({ sign, children }: { sign?: Sign; children: string }) => (
    <View className="flex-row items-center gap-1.5">
        {sign ? <SignIcon sign={sign} /> : null}
        <Text className={clsx("shrink text-sm", sign === "stop" ? "font-semibold text-destructive" : "font-medium text-muted-foreground")}>{children}</Text>
    </View>
);

export const statusSigns: Record<DisplayStatus, Sign> = { todo: "todo", ok: "done", no_proof: "attention", warning: "attention", problem: "stop", not_applicable: "done" };

export const StatusLabel = ({ status }: { status: DisplayStatus }) => <StatusLine sign={statusSigns[status]}>{t(`status.${status}`)}</StatusLine>;

interface NoticeProps {
    /** stop: only for a danger, in red. attention: something is still open. */
    tone?: "attention" | "stop" | "done";
    title: string;
    children?: string;
    /** Opens what it is about. */
    onPress?(): void;
    /** Buttons under the words. */
    more?: ReactNode;
}

/** The one tinted box that a page may have, for what people must see first. Other notes are a Hint. */
export function Notice({ tone = "attention", title, children, onPress, more }: NoticeProps) {
    const stop = tone === "stop";
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLiveRegion="polite"
            disabled={!onPress}
            onPress={onPress}
            className={clsx("flex-row items-center gap-3 rounded-panel p-4.5", tone === "done" ? "bg-done" : "bg-notice", onPress && "active:opacity-80")}
        >
            <View className="flex-1 gap-2">
                <View className="flex-row items-center gap-3">
                    <SignIcon sign={tone === "done" ? "done" : tone} color={stop ? undefined : "primary"} size={27} />
                    <LargeText size="xl" most={1.4} className={clsx("flex-1 font-bold", stop ? "text-destructive" : "text-foreground")}>
                        {title}
                    </LargeText>
                </View>
                {children ? <Body>{children}</Body> : null}
                {more ? <View className="pt-2">{more}</View> : null}
            </View>
            {onPress ? <Icon name="chevron-right" size={20} /> : null}
        </Pressable>
    );
}

/** A note that helps but does not have to be read: a green line icon and soft words, without a box. */
export const Hint = ({ icon = "info", children }: { icon?: IconName; children: ReactNode }) => (
    <View className="flex-row gap-3">
        <View className="pt-px">
            <Icon name={icon} color="primary" size={21} />
        </View>
        <Text className="flex-1 text-sm font-normal text-muted-foreground">{children}</Text>
    </View>
);

/** One fact with its name: a green line icon, a strong line and what it means. */
export const Point = ({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) => (
    <View className="flex-row gap-3.5">
        <Icon name={icon} color="primary" />
        <View className="flex-1 gap-0.5">
            <Text className="text-md font-semibold text-foreground">{title}</Text>
            {typeof children === "string" ? <Text className="text-md font-normal text-muted-foreground">{children}</Text> : children}
        </View>
    </View>
);

/** How far something is: "12 of 16 checks", "75%" and a line. */
export function Progress({ label, part }: { label: string; /** From 0 to 1. */ part: number }) {
    return (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={label} className="gap-2">
            <View className="flex-row items-center justify-between gap-3">
                <Text className="shrink text-md font-semibold text-foreground">{label}</Text>
                <Text className="text-md font-medium text-foreground">{`${Math.round(part * 100)}%`}</Text>
            </View>
            <View className="h-[7px] overflow-hidden rounded bg-track">
                {/* It is there when the page opens, and only moves when a check is done. */}
                <Fill from={part} to={part} />
            </View>
        </View>
    );
}

/** The large green circle for something that was finished or sent. */
export const BigSign = ({ icon, size = 104 }: { icon: IconName; size?: number }) => (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            <Defs>
                <LinearGradient id="sign" x1="0.2" y1="0" x2="0.6" y2="1">
                    <Stop offset="0" stopColor={colors.badge} />
                    <Stop offset="1" stopColor={colors.primary} />
                </LinearGradient>
            </Defs>
            <Circle cx={50} cy={50} r={50} fill="url(#sign)" />
        </Svg>
        <Icon name={icon} color="onPrimary" size={size * 0.58} line={icon === "check" ? 2.4 : 1.8} />
    </View>
);

/** Nothing is here yet: a soft circle with one icon, and what will be here in plain words. The buttons are in the footer of the page. */
export const EmptyState = ({ title, body, icon }: { title: string; body?: string; icon: IconName }) => (
    <View className="items-center gap-7 px-2 py-6">
        <View className="h-27 w-27 items-center justify-center rounded-full bg-sage">
            <Icon name={icon} color="primary" size={50} />
        </View>
        <View className="items-center gap-2">
            <LargeText size="2xl" most={1.4} accessibilityRole="header" aria-level={2} className="text-center font-bold text-foreground">
                {title}
            </LargeText>
            {body ? <Text className="text-center text-base font-normal text-muted-foreground">{body}</Text> : null}
        </View>
    </View>
);

interface ErrorNoteProps {
    /** Why it did not work. Without it, only that it did not. */
    children?: string;
    onRetry?(): void;
    /** Only no internet. That is not a fault, so the sign is not red. */
    offline?: boolean;
}

/** Something that was pressed did not work. It is said next to what was pressed. */
export const ErrorNote = ({ children, onRetry, offline = false }: ErrorNoteProps) => (
    <Enter entering={FadeIn.duration(motion.normal)}>
        <View accessibilityLiveRegion="polite" className="flex-row gap-3">
            <View className="pt-0.5">{offline ? <Icon name="wifi-off" color="primary" size={21} /> : <SignIcon sign="stop" size={21} />}</View>
            <View className="flex-1">
                <Text className="text-md font-normal text-foreground">{children ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}</Text>
                {onRetry ? (
                    <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-11 justify-center self-start active:opacity-60">
                        <Text className="text-md font-semibold text-primary">{t("common.tryAgain")}</Text>
                    </Pressable>
                ) : null}
            </View>
        </View>
    </Enter>
);

interface ErrorStateProps {
    /** It has to come from the internet. */
    offline?: boolean;
    /** What was read before is still on the page, so only a note is needed. */
    old?: boolean;
    onRetry?(): void;
}

/** A page that could not be shown: a sign, a few words and a way to try again. */
export function ErrorState({ offline = false, old = false, onRetry }: ErrorStateProps) {
    if (old) return <ErrorNote offline={offline} onRetry={onRetry}>{t("common.old")}</ErrorNote>;
    return (
        <Enter entering={FadeIn.duration(motion.normal)}>
            <View accessibilityLiveRegion="polite" className="gap-4 py-6">
                <EmptyState icon={offline ? "wifi-off" : "circle-alert"} title={t(offline ? "common.offlineTitle" : "common.errorTitle")} body={t(offline ? "common.offlineBody" : "common.errorBody")} />
                {onRetry ? <Button kind="secondary" icon="refresh" label={t("common.tryAgain")} onPress={onRetry} /> : null}
            </View>
        </Enter>
    );
}
