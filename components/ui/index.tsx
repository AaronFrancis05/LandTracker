import { clsx } from "clsx";
import { router, useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Children, useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Contours } from "@/components/Contours";
import { MarkWaiting } from "@/components/Mark";
import { Enter, Press, Slider, Turn } from "@/components/motion";
import { iconPaths } from "@/components/ui/icons";
import { colors, components, motion, radii, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

export type IconName = keyof typeof iconPaths;
export type Color = keyof typeof colors;

/** One set of icons, Phosphor. Lines for things you can do, filled for a status or the open tab. */
export const Icon = ({ name, color = "foreground", size = 24 }: { name: IconName; color?: Color; size?: number }) => (
    <Svg width={size} height={size} viewBox="0 0 256 256" style={styles.icon} aria-hidden importantForAccessibility="no-hide-descendants">
        <Path d={iconPaths[name]} fill={colors[color]} />
    </Svg>
);

interface IconButtonProps {
    icon: IconName;
    /** Said by screen readers, because there is no word to see. Only for actions everyone knows. */
    label: string;
    onPress(): void;
    /** Plain, white on top of a photo, green for the main thing, or yellow for the one thing that adds something. */
    kind?: "plain" | "onPhoto" | "primary" | "bright";
    disabled?: boolean;
    busy?: boolean;
    expanded?: boolean;
}

const iconButtonLook: Record<NonNullable<IconButtonProps["kind"]>, { box: string; color: Color }> = {
    plain: { box: "h-12 w-12 rounded-full bg-surface active:bg-soft", color: "foreground" },
    onPhoto: { box: "h-12 w-12 rounded-full bg-paper active:bg-soft", color: "foreground" },
    primary: { box: "h-14 w-14 rounded-full bg-primary active:opacity-85", color: "onPrimary" },
    bright: { box: "h-14 w-14 rounded-full bg-beacon active:opacity-85", color: "foreground" },
};

export function IconButton({ icon, label, onPress, kind = "plain", disabled = false, busy = false, expanded }: IconButtonProps) {
    const inactive = disabled || busy;
    const look = iconButtonLook[kind];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: inactive, busy, expanded }}
            aria-expanded={expanded}
            disabled={inactive}
            onPress={onPress}
            className={clsx("items-center justify-center", look.box, inactive && "opacity-50")}
        >
            {busy ? <ActivityIndicator color={colors[look.color]} /> : <Icon name={icon} color={look.color} />}
        </Pressable>
    );
}

interface ScreenProps {
    children: ReactNode;
    title?: string;
    back?: boolean;
    /** Replaces the usual way back, for example to the step before. */
    onBack?(): void;
    /** The main action. Stays at the bottom, where a thumb can reach it. */
    footer?: ReactNode;
    /** Shown between the back button and the title. */
    top?: ReactNode;
    /** Shown in place of the large title, for a land card that holds the name. The title is still used in the bar. */
    heading?: ReactNode;
    /** A photo from edge to edge at the top. The page slides over it, and the back button is on it. */
    photo?: ReactNode;
    /** A small title beside the back button that never scrolls away, for conversations. */
    bar?: string;
    /** On the right of the bar. */
    action?: ReactNode;
    /** Stays under the bar, for example tabs. */
    under?: ReactNode;
    /** One of the five main pages, with the floating bar under it. */
    tab?: boolean;
    /** For conversations: opens at the newest message and stays there. */
    startAtEnd?: boolean;
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

/** The back button of an Android phone goes one step back too, so nobody loses what they typed. */
function PhoneBack({ onBack }: { onBack(): void }) {
    const latest = useRef(onBack);
    useEffect(() => {
        latest.current = onBack;
    });
    useFocusEffect(
        useCallback(() => {
            const listener = BackHandler.addEventListener("hardwareBackPress", () => {
                latest.current();
                return true;
            });
            return () => listener.remove();
        }, []),
    );
    return null;
}

/** Keeps the clock and the battery readable on any photo. */
export function PhotoStatusBar() {
    const { top } = useSafeAreaInsets();
    return (
        <>
            {useIsFocused() ? <StatusBar style="light" /> : null}
            <View className="absolute inset-x-0 top-0 bg-foreground opacity-40" style={{ height: top }} />
        </>
    );
}

/** The photo goes up slower than the page, and grows when the page is pulled down. */
export function photoMoves(offset: number) {
    "worklet";
    return offset < 0 ? { transform: [{ translateY: offset / 2 }, { scale: 1 - offset / 300 }] } : { transform: [{ translateY: offset * 0.35 }, { scale: 1 }] };
}

/** How much of the bottom the floating bar takes. */
export const overTabs = (safeBottom: number) => components.tabBar.height + components.tabBar.gap + safeBottom;

export function Screen({ children, title, back = false, onBack, footer, top, heading, photo, bar, action, under, tab = false, startAtEnd = false }: ScreenProps) {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    // Where the large title ends. After it scrolls away, a small one takes its place in the bar.
    const pageStart = useRef(0);
    const titleEnd = useRef(Infinity);
    const [passed, setPassed] = useState(false);
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // Always a function: on the web a handler that is added after loading is never called.
    const toEnd = () => {
        if (startAtEnd) scroll.current?.scrollToEnd({ animated: false });
    };
    const hasBack = back || Boolean(onBack);
    const onPhoto = Boolean(photo) && !passed;
    const small = bar ?? (passed && hasBack ? title : undefined);
    const barRow = (
        <View className={clsx("min-h-16 flex-row items-center gap-3 px-4", small && !under && "border-b border-border")}>
            <IconButton icon="arrow-left" label={t("common.back")} onPress={onBack ?? goBack} />
            <Text numberOfLines={1} className="flex-1 text-base font-sans-semibold text-foreground">
                {small}
            </Text>
            {action}
        </View>
    );
    const { top: safeTop, bottom: safeBottom } = useSafeAreaInsets();
    return (
        <View className="flex-1 bg-background">
            {onBack && Platform.OS === "android" ? <PhoneBack onBack={onBack} /> : null}
            <SafeAreaView className="flex-1" edges={["left", "right", ...(footer ? (["bottom"] as const) : []), ...(photo ? [] : (["top"] as const))]}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                    <View className="w-full max-w-[640px] flex-1 self-center">
                        {hasBack && !photo ? barRow : null}
                        {under ? <View className="px-4 pb-1">{under}</View> : null}
                        <ScrollView
                            ref={scroll}
                            onContentSizeChange={toEnd}
                            onLayout={toEnd}
                            onScroll={({ nativeEvent }) => {
                                offset.set(nativeEvent.contentOffset.y);
                                // With a photo, the bar comes when the photo has gone, before the page slides under the back button.
                                setPassed(nativeEvent.contentOffset.y > (photo ? pageStart.current - safeTop - spacing[14] : pageStart.current + titleEnd.current));
                            }}
                            scrollEventThrottle={16}
                            className="flex-1"
                            contentContainerStyle={{ paddingBottom: tab ? overTabs(safeBottom) + spacing[8] : spacing[12] }}
                            keyboardShouldPersistTaps="handled"
                        >
                            {photo ? <Animated.View style={behind}>{photo}</Animated.View> : null}
                            <View
                                onLayout={({ nativeEvent: { layout } }) => (pageStart.current = layout.y)}
                                className={clsx("px-4", photo ? "-mt-7 rounded-t-sheet bg-background" : "", photo ? "pt-7" : bar || !hasBack ? "pt-5" : "pt-3")}
                            >
                                {top}
                                {title ? (
                                    <View onLayout={({ nativeEvent: { layout } }) => (titleEnd.current = layout.y + layout.height)}>
                                        {heading ??
                                            (hasBack || !action ? (
                                                <Title>{title}</Title>
                                            ) : (
                                                <View className="flex-row items-center gap-3">
                                                    <View className="flex-1">
                                                        <Title>{title}</Title>
                                                    </View>
                                                    {action}
                                                </View>
                                            ))}
                                    </View>
                                ) : null}
                                <View className={clsx("gap-6", title && "pt-5")}>{children}</View>
                            </View>
                        </ScrollView>
                        {onPhoto && hasBack ? (
                            <View className="absolute left-4" style={{ top: safeTop + spacing[3] }}>
                                <IconButton kind="onPhoto" icon="arrow-left" label={t("common.back")} onPress={onBack ?? goBack} />
                            </View>
                        ) : null}
                        {photo && passed && hasBack ? (
                            <View className="absolute inset-x-0 top-0 bg-background" style={{ paddingTop: safeTop }}>
                                {barRow}
                            </View>
                        ) : null}
                        {onPhoto ? <PhotoStatusBar /> : null}
                        {footer ? <View className="gap-2 px-4 pb-4 pt-2" style={tab ? { marginBottom: overTabs(safeBottom) } : undefined}>{footer}</View> : null}
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

/** A long name is written smaller, and a title is large already, so what comes under it stays in view. */
export const Title = ({ children }: { children: string }) => (
    <Text accessibilityRole="header" aria-level={1} maxFontSizeMultiplier={1.3} className={clsx("font-display text-foreground", children.length > 34 ? "text-2xl" : "text-3xl")}>
        {children}
    </Text>
);

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" aria-level={2} className="text-xl font-display text-foreground">
        {children}
    </Text>
);

export const Body = ({ children, muted = false, strong = false }: { children: ReactNode; muted?: boolean; strong?: boolean }) => (
    <Text className={clsx("text-base", strong ? "font-sans-semibold" : "font-sans", muted ? "text-muted-foreground" : "text-foreground")}>
        {children}
    </Text>
);

export const Small = ({ children }: { children: ReactNode }) => (
    <Text className="text-sm font-sans text-muted-foreground">{children}</Text>
);

/** A heading that sits close to what it names, with clear space above it. */
export const Section = ({ title, help, children }: { title?: string; help?: string; children: ReactNode }) => (
    <View className="gap-4 pt-4">
        {title ? (
            <View className="gap-1">
                <Heading>{title}</Heading>
                {help ? <Body muted>{help}</Body> : null}
            </View>
        ) : null}
        {children}
    </View>
);

/** A white card for something to read, a small form or a decision. Never a card inside a card. */
export const Card = ({ children }: { children: ReactNode }) => <View className="gap-4 rounded-panel bg-surface p-5">{children}</View>;

/** One white card of rows, with a thin line between them. */
export function Group({ children }: { children: ReactNode }) {
    return (
        <View className="overflow-hidden rounded-panel bg-surface">
            {Children.toArray(children).map((child, index) => (
                <View key={index} className={clsx(index > 0 && "border-t border-border")}>
                    {child}
                </View>
            ))}
        </View>
    );
}

/** Something to read in a Group: a small name with its value under it. */
export const Fact = ({ label, children }: { label: string; children: string }) => (
    <View className="gap-1 px-5 py-4">
        <Small>{label}</Small>
        <Body>{children}</Body>
    </View>
);

interface RowProps {
    label: string;
    detail?: string;
    icon?: IconName;
    iconColor?: Color;
    /** A picture in place of the icon. */
    leading?: ReactNode;
    danger?: boolean;
    disabled?: boolean;
    onPress?(): void;
    children?: ReactNode;
}

/** An icon in a white circle, on a tile. */
export const RoundIcon = ({ icon, color = "primary", large = false }: { icon: IconName; color?: Color; large?: boolean }) => (
    <View className={clsx("items-center justify-center rounded-full bg-paper", large ? "h-14 w-14" : "h-11 w-11")}>
        <Icon name={icon} color={color} size={large ? 28 : 22} />
    </View>
);

/** A line in a Group. Opens something when onPress is given. */
export function Row({ label, detail, icon, iconColor, leading, danger = false, disabled = false, onPress, children }: RowProps) {
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityState={{ disabled }}
            disabled={!onPress || disabled}
            onPress={onPress}
            className={clsx("min-h-16 flex-row items-center gap-4 px-5 py-4", onPress && "active:bg-soft", disabled && "opacity-50")}
        >
            {leading ??
                (icon ? (
                    danger ? (
                        <RoundIcon icon={icon} color="destructive" />
                    ) : (
                        <RoundIcon icon={icon} color={iconColor} />
                    )
                ) : null)}
            <View className="flex-1 gap-1">
                <Text className={clsx("text-base", detail || children ? "font-sans-semibold" : "font-sans", danger ? "text-destructive" : "text-foreground")}>{label}</Text>
                {detail ? <Small>{detail}</Small> : null}
                {children}
            </View>
            {onPress && !danger ? <Icon name="caret-right" color="control" size={20} /> : null}
        </Pressable>
    );
}

interface ButtonProps {
    label: string;
    /** A few words over the label, for "Do this next". */
    over?: string;
    onPress(): void;
    /** One primary button on each screen. */
    kind?: "primary" | "secondary" | "quiet" | "danger";
    icon?: IconName;
    disabled?: boolean;
    busy?: boolean;
}

const buttonLook: Record<NonNullable<ButtonProps["kind"]>, { box: string; text: string; icon: Color }> = {
    primary: { box: "bg-primary active:opacity-85", text: "text-on-primary", icon: "onPrimary" },
    secondary: { box: "bg-soft active:opacity-75", text: "text-foreground", icon: "foreground" },
    quiet: { box: "active:bg-soft", text: "text-primary", icon: "primary" },
    danger: { box: "active:bg-destructive-soft", text: "text-destructive", icon: "destructive" },
};

export function Button({ label, over, onPress, kind = "primary", icon, disabled = false, busy = false }: ButtonProps) {
    const inactive = disabled || busy;
    const look = buttonLook[kind];
    return (
        <Press
            accessibilityRole="button"
            accessibilityState={{ disabled: inactive, busy }}
            disabled={inactive}
            onPress={onPress}
            className={clsx("min-h-14 flex-row items-center justify-center gap-3 rounded-full px-6 py-3", look.box, inactive && "opacity-50")}
        >
            {busy ? <ActivityIndicator color={colors[look.icon]} /> : icon ? <Icon name={icon} color={look.icon} /> : null}
            {over ? (
                <>
                    <View className="flex-1">
                        <Text className={clsx("text-sm font-sans", look.text)}>{over}</Text>
                        <Text className={clsx("text-base font-sans-semibold", look.text)}>{label}</Text>
                    </View>
                    <Icon name="arrow-right" color={look.icon} />
                </>
            ) : (
                <Text className={clsx("shrink text-center text-base font-sans-semibold", look.text)}>{label}</Text>
            )}
        </Press>
    );
}

/** Two or three ways to do the same thing, as tiles beside each other. Under each other when the text on the phone is large. */
export function Tiles({ options, disabled = false }: { options: { label: string; icon: IconName; onPress(): void }[]; disabled?: boolean }) {
    const large = useWindowDimensions().fontScale > 1.25;
    return (
        <View className={clsx("gap-3", !large && "flex-row")}>
            {options.map(({ label, icon, onPress }) => (
                <View key={label} className={large ? undefined : "flex-1"}>
                    <Press
                        accessibilityRole="button"
                        accessibilityState={{ disabled }}
                        disabled={disabled}
                        onPress={onPress}
                        className={clsx("items-center gap-3 rounded-panel bg-surface px-2 py-5 active:bg-soft", large ? "flex-row px-5" : "min-h-36 grow", disabled && "opacity-50")}
                    >
                        <RoundIcon large icon={icon} />
                        <Text className={clsx("text-sm font-sans-semibold text-foreground", large ? "flex-1" : "text-center")}>{label}</Text>
                    </Press>
                </View>
            ))}
        </View>
    );
}

/** The message box: one line that grows, with the send button beside it. */
export function Composer({ label, sendLabel, value, onChangeText, onSend, busy }: { label: string; sendLabel: string; value: string; onChangeText(text: string): void; onSend(): void; busy: boolean }) {
    return (
        <View className="flex-row items-end gap-3">
            <TextInput
                accessibilityLabel={label}
                placeholder={label}
                placeholderTextColor={colors.mutedForeground}
                value={value}
                onChangeText={onChangeText}
                multiline
                rows={1}
                maxLength={2000}
                className="max-h-32 min-h-14 flex-1 rounded-control border border-control bg-paper px-5 py-3.5 text-base font-sans text-foreground outline-none"
            />
            <IconButton kind="primary" icon="paper-plane-right-fill" label={sendLabel} busy={busy} disabled={!value.trim()} onPress={onSend} />
        </View>
    );
}

/** One small line about what to change in a form. */
export const FormError = ({ children }: { children: string }) => (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
        <Icon name="warning-circle-fill" color="destructive" size={20} />
        <Text className="flex-1 text-sm font-sans-semibold text-destructive">{children}</Text>
    </View>
);

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className"> & { label: string; error?: string | null; help?: string; optional?: boolean; icon?: IconName; /** For a short code. */ large?: boolean; /** For a password. The eye shows what was typed. */ secret?: boolean };

export function TextField({ label, error, help, optional = false, icon, large = false, secret = false, onFocus, onBlur, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    const [shown, setShown] = useState(false);
    return (
        <View className="gap-2">
            <Text className="text-base font-sans-semibold text-foreground">
                {label}
                {optional ? <Text className="font-sans text-muted-foreground"> ({t("common.optional")})</Text> : null}
            </Text>
            <View
                className={clsx(
                    "flex-row items-center gap-3 rounded-control border bg-paper px-4",
                    large ? "min-h-20" : "min-h-14",
                    error ? "border-destructive" : focused ? "border-2 border-primary" : "border-control",
                )}
            >
                {icon ? <Icon name={icon} color="mutedForeground" /> : null}
                <TextInput
                    accessibilityLabel={label}
                    accessibilityHint={error ?? help}
                    aria-invalid={Boolean(error)}
                    placeholderTextColor={colors.mutedForeground}
                    onFocus={(event) => {
                        setFocused(true);
                        onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        onBlur?.(event);
                    }}
                    className={clsx(
                        "min-w-0 flex-1 self-stretch py-3 text-foreground outline-none",
                        large ? "text-2xl font-sans-semibold tracking-widest" : "text-base font-sans",
                        input.multiline && "min-h-24",
                    )}
                    textAlignVertical={input.multiline ? "top" : "center"}
                    {...(secret && { secureTextEntry: !shown, autoCapitalize: "none", autoCorrect: false })}
                    {...input}
                />
                {secret ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t(shown ? "signIn.hide" : "signIn.show")}
                        onPress={() => setShown(!shown)}
                        className="-mr-3 h-12 w-12 items-center justify-center active:opacity-70"
                    >
                        <Icon name={shown ? "eye-slash" : "eye"} color="mutedForeground" />
                    </Pressable>
                ) : null}
            </View>
            {error ? (
                <FormError>{error}</FormError>
            ) : help ? (
                <Small>{help}</Small>
            ) : null}
        </View>
    );
}

interface ChoiceProps<T extends string> {
    options: { value: T; label: string; help?: string; icon?: IconName; iconColor?: Color }[];
    value: T | null;
    onChange(value: T): void;
    /** Already on a tile, so the choices are white. */
    inCard?: boolean;
}

export function Choices<T extends string>({ options, value, onChange, inCard = false }: ChoiceProps<T>) {
    return (
        <View accessibilityRole="radiogroup" className="gap-2">
            {options.map((option) => {
                const selected = option.value === value;
                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        aria-checked={selected}
                        onPress={() => onChange(option.value)}
                        className={clsx(
                            "min-h-16 flex-row items-center gap-4 rounded-panel px-4 py-4",
                            selected ? "bg-primary" : inCard ? "bg-paper active:bg-soft" : "bg-surface active:bg-soft",
                        )}
                    >
                        {option.icon ? <RoundIcon icon={option.icon} color={option.iconColor} /> : null}
                        <View className="flex-1 gap-1">
                            <Text className={clsx("text-base font-sans-semibold", selected ? "text-on-primary" : "text-foreground")}>{option.label}</Text>
                            {option.help ? <Text className={clsx("text-sm font-sans", selected ? "text-on-primary" : "text-muted-foreground")}>{option.help}</Text> : null}
                        </View>
                        <Enter key={String(selected)} entering={selected ? FadeIn.duration(motion.quick) : undefined}>
                            <Icon name={selected ? "check-circle-fill" : "circle"} color={selected ? "beacon" : "control"} />
                        </Enter>
                    </Pressable>
                );
            })}
        </View>
    );
}

/** Short choices side by side. They slide when there are too many for the screen. */
export function Chips<T extends string>({ label, options, value, onChange, onMap = false }: { label: string; options: { value: T; label: string; icon?: IconName }[]; value: T; onChange(value: T): void; /** White, over a map. */ onMap?: boolean }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-2 px-4" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row gap-2">
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            aria-checked={selected}
                            onPress={() => onChange(option.value)}
                            className={clsx("min-h-12 flex-row items-center justify-center gap-2 rounded-full px-5", selected ? "bg-primary" : onMap ? "bg-paper active:bg-soft" : "bg-surface active:bg-soft")}
                        >
                            {option.icon ? <Icon name={option.icon} color={selected ? "onPrimary" : "foreground"} size={20} /> : null}
                            <Text className={clsx("text-base", selected ? "font-sans-semibold text-on-primary" : "font-sans-semibold text-foreground")}>{option.label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </ScrollView>
    );
}

/** Two or three ways to see the same thing. With large text they slide sideways. */
export function Segments<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange(value: T): void }) {
    const [places, setPlaces] = useState<Partial<Record<T, { x: number; width: number }>>>({});
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0 rounded-full bg-surface" contentContainerClassName="min-w-full" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="tablist" className="flex-1 flex-row gap-1 px-1">
                <Slider place={places[value]} style={styles.tray} />
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                            aria-selected={selected}
                            onPress={() => onChange(option.value)}
                            onLayout={({ nativeEvent: { layout } }) => setPlaces((now) => ({ ...now, [option.value]: { x: layout.x, width: layout.width } }))}
                            className="min-h-14 grow justify-center active:opacity-60"
                        >
                            <View className="min-h-12 items-center justify-center px-4">
                                <Text className={clsx("text-base font-sans-semibold", selected ? "text-on-primary" : "text-muted-foreground")}>{option.label}</Text>
                            </View>
                        </Pressable>
                    );
                })}
            </View>
        </ScrollView>
    );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange(value: boolean): void }) {
    return (
        <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: value }}
            aria-checked={value}
            onPress={() => onChange(!value)}
            className="min-h-14 flex-row items-center gap-4 px-5 py-4 active:bg-soft"
        >
            <Icon name={value ? "check-square-fill" : "square"} color={value ? "primary" : "control"} />
            <Text className="flex-1 text-base font-sans text-foreground">{label}</Text>
        </Pressable>
    );
}

/** Extra detail that stays closed until someone wants it. */
export function Disclosure({ title, icon, children, open: startsOpen = false }: { title: string; icon?: IconName; children: ReactNode; open?: boolean }) {
    const [open, setOpen] = useState(startsOpen);
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                onPress={() => setOpen(!open)}
                className="min-h-16 flex-row items-center gap-4 px-5 py-4 active:bg-soft"
            >
                {icon ? <RoundIcon icon={icon} /> : null}
                <Text className={clsx("flex-1 text-base text-foreground", open ? "font-sans-semibold" : "font-sans")}>{title}</Text>
                <Turn on={open}>
                    <Icon name="caret-down" color="control" size={20} />
                </Turn>
            </Pressable>
            {open ? (
                <Enter entering={startsOpen ? undefined : FadeInDown.duration(motion.normal)}>
                    <View className="gap-4 px-5 pb-6 pt-1">{children}</View>
                </Enter>
            ) : null}
        </View>
    );
}

export const statusLook: Record<DisplayStatus, { icon: IconName; color: Color; text: string }> = {
    todo: { icon: "circle-dashed", color: "mutedForeground", text: "text-muted-foreground" },
    ok: { icon: "check-circle-fill", color: "success", text: "text-success" },
    no_proof: { icon: "chat-circle-text-fill", color: "warning", text: "text-warning" },
    warning: { icon: "warning-circle-fill", color: "warning", text: "text-warning" },
    problem: { icon: "warning-fill", color: "destructive", text: "text-destructive" },
    not_applicable: { icon: "minus-circle-fill", color: "mutedForeground", text: "text-muted-foreground" },
};

/** Always a word and an icon, never colour alone. */
export function StatusLabel({ status }: { status: DisplayStatus }) {
    const look = statusLook[status];
    return (
        <View className="flex-row items-center gap-2">
            <Icon name={look.icon} color={look.color} size={20} />
            <Text className={clsx("text-sm font-sans-semibold", look.text)}>{t(`status.${status}`)}</Text>
        </View>
    );
}

interface NoticeProps {
    children: ReactNode;
    icon?: IconName;
    iconColor?: Color;
    /** problem: pale red, only for something wrong with the land or the listing. warning: pale yellow. */
    tone?: "info" | "warning" | "problem";
}

export function Notice({ children, icon, iconColor = "mutedForeground", tone = "info" }: NoticeProps) {
    const problem = tone === "problem";
    const warns = tone === "warning";
    const sign = icon ?? (problem ? "warning-fill" : warns ? "warning-circle-fill" : undefined);
    return (
        <View accessibilityLiveRegion="polite" className={clsx("flex-row gap-3 rounded-panel p-5", problem ? "bg-destructive-soft" : warns ? "bg-beacon" : "bg-surface")}>
            {/* As high as the first line of the words. */}
            {sign ? (
                <View className="pt-0.5">
                    <Icon name={sign} color={problem ? "destructive" : warns ? "warning" : iconColor} size={22} />
                </View>
            ) : null}
            <Text className={clsx("flex-1 text-base text-foreground", problem ? "font-sans-semibold" : "font-sans")}>{children}</Text>
        </View>
    );
}

export const Loading = () => (
    <View className="items-center gap-3 py-12">
        <MarkWaiting size={96} />
        <Body muted>{t("common.loading")}</Body>
    </View>
);

export function EmptyState({ title, body, icon, children }: { title: string; body?: string; /** Shown on the dark ground. */ icon?: IconName; /** A photo in place of the icon. */ children?: ReactNode }) {
    return (
        <View className="overflow-hidden rounded-panel bg-surface">
            {children}
            {icon ? (
                <Contours>
                    <View className="items-center justify-center py-10">
                        <RoundIcon large icon={icon} />
                    </View>
                </Contours>
            ) : null}
            <View className="items-center gap-3 px-6 py-6">
                <Text className="text-center text-xl font-display text-foreground">{title}</Text>
                {body ? <Text className="text-center text-base font-sans text-muted-foreground">{body}</Text> : null}
            </View>
        </View>
    );
}

/** Something in the app went wrong. The red sign is kept for a problem with land. */
export function ErrorState({ message, onRetry }: { message?: string; onRetry?(): void }) {
    return (
        <View className="gap-3">
            <Notice icon="warning-circle" iconColor="destructive">{message ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}</Notice>
            {onRetry ? <Button kind="secondary" label={t("common.tryAgain")} onPress={onRetry} /> : null}
        </View>
    );
}

const styles = StyleSheet.create({ icon: { flexShrink: 0 }, tray: { position: "absolute", left: 0, top: 4, bottom: 4, borderRadius: radii.sheet, backgroundColor: colors.primary } });
