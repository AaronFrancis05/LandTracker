import { clsx } from "clsx";
import { router, useFocusEffect, useIsFocused, useScrollToTop } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Enter, Press, Slider, Turn } from "@/components/motion";
import { iconPaths } from "@/components/ui/icons";
import { LARGE_TEXT, colors, components, fontSizes, lift, motion, radii, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

export type IconName = keyof typeof iconPaths;
export type Color = keyof typeof colors;

/** One set of icons, Phosphor, as plain lines. Only the open tab is filled. An icon never stands in a circle or a square of its own. */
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
    /** Plain, white on top of a photo, or green for the main thing. */
    kind?: "plain" | "onPhoto" | "primary";
    disabled?: boolean;
    busy?: boolean;
    expanded?: boolean;
}

const iconButtonLook: Record<NonNullable<IconButtonProps["kind"]>, { box: string; color: Color }> = {
    plain: { box: "h-12 w-12 rounded-full active:bg-soft", color: "foreground" },
    onPhoto: { box: "h-12 w-12 rounded-full bg-paper active:bg-soft", color: "foreground" },
    primary: { box: "h-12 w-12 rounded-full bg-primary active:opacity-85", color: "onPrimary" },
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
    /** One of the five main pages, with the bar under it. */
    tab?: boolean;
    /** For conversations: opens at the newest message and stays there. */
    startAtEnd?: boolean;
    /** Reads again when the page is pulled down. Only for what comes from the internet. */
    onRefresh?(): Promise<unknown>;
    /** Why the last thing did not work, or true to say only that it did not. It stays in view above the button that was pressed. */
    error?: string | boolean | null;
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

/** The back button of an Android phone goes one step back too, so nobody loses what they typed. */
export function PhoneBack({ onBack }: { onBack(): void }) {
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

/** How much of the bottom the bar takes. */
export const overTabs = (safeBottom: number) => components.tabBar.height + safeBottom;

export function Screen({ children, title, back = false, onBack, footer, top, heading, photo, bar, action, under, tab = false, startAtEnd = false, onRefresh, error }: ScreenProps) {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    // A tap on the open tab goes to the top of its page.
    useScrollToTop(scroll);
    const [pulled, setPulled] = useState(false);
    const refresh = () => {
        setPulled(true);
        void onRefresh?.().finally(() => setPulled(false));
    };
    // Where the large title ends. After it scrolls away, a small one takes its place in the bar.
    const pageStart = useRef(0);
    const titleEnd = useRef(Infinity);
    const [passed, setPassed] = useState(false);
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // Always a function: on the web a handler that is added after loading is never called.
    const toEnd = () => {
        if (!startAtEnd) return;
        const go = () => scroll.current?.scrollToEnd({ animated: false });
        go();
        // Once more when it is drawn: while the page still slides in, the first one can come too early.
        requestAnimationFrame(go);
    };
    const hasBack = back || Boolean(onBack);
    const onPhoto = Boolean(photo) && !passed;
    const small = bar ?? (passed && hasBack ? title : undefined);
    const barRow = (
        <View className={clsx("min-h-14 flex-row items-center gap-1 px-1", small && !under && "border-b border-border")}>
            <IconButton icon="arrow-left" label={t("common.back")} onPress={onBack ?? goBack} />
            <Text numberOfLines={1} className="flex-1 text-lg font-medium text-foreground">
                {small}
            </Text>
            {action}
        </View>
    );
    const { top: safeTop, bottom: safeBottom } = useSafeAreaInsets();
    return (
        <View className="flex-1 bg-background">
            {onBack && Platform.OS === "android" ? <PhoneBack onBack={onBack} /> : null}
            <SafeAreaView className="flex-1" edges={["left", "right", ...((footer || error) && !tab ? (["bottom"] as const) : []), ...(photo ? [] : (["top"] as const))]}>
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
                            refreshControl={onRefresh ? <RefreshControl refreshing={pulled} onRefresh={refresh} colors={[colors.primary]} tintColor={colors.primary} /> : undefined}
                            className="flex-1"
                            contentContainerStyle={{ paddingBottom: tab ? overTabs(safeBottom) + spacing[6] : spacing[12] }}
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
                                            (hasBack ? (
                                                <Title>{title}</Title>
                                            ) : (
                                                <View className="min-h-12 flex-row items-center gap-3">
                                                    <View className="flex-1">
                                                        <Title main={tab}>{title}</Title>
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
                            <View className="absolute left-3" style={{ top: safeTop + spacing[2] }}>
                                <IconButton kind="onPhoto" icon="arrow-left" label={t("common.back")} onPress={onBack ?? goBack} />
                            </View>
                        ) : null}
                        {photo && passed && hasBack ? (
                            <View className="absolute inset-x-0 top-0 bg-background" style={{ paddingTop: safeTop }}>
                                {barRow}
                            </View>
                        ) : null}
                        {onPhoto ? <PhotoStatusBar /> : null}
                        {footer || error ? (
                            <View className="gap-2 px-4 pb-4 pt-2" style={tab ? { marginBottom: overTabs(safeBottom) } : undefined}>
                                {error ? <ErrorNote>{error === true ? undefined : error}</ErrorNote> : null}
                                {footer}
                            </View>
                        ) : null}
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

/**
 * Text that is large already. It grows with the phone's text size, but only up to `most` times.
 * The size is worked out here, because with maxFontSizeMultiplier Android still stretches the space between the lines.
 */
export function LargeText({ size, most, style, ...rest }: ComponentProps<typeof Text> & { size: keyof typeof fontSizes; most: number }) {
    const grown = Math.min(useWindowDimensions().fontScale, most);
    const [fontSize, lineHeight, letterSpacing] = fontSizes[size];
    return <Text {...rest} allowFontScaling={false} style={[{ fontSize: fontSize * grown, lineHeight: lineHeight * grown, letterSpacing: letterSpacing * grown }, style]} />;
}

/** A title is large already, so it grows only a little and what comes under it stays in view. */
export const Title = ({ children, main = false }: { children: string; /** One of the five main pages. */ main?: boolean }) => (
    <LargeText size={main ? "3xl" : "2xl"} most={1.3} accessibilityRole="header" aria-level={1} className="font-semibold text-foreground">
        {children}
    </LargeText>
);

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" aria-level={2} className="text-lg font-semibold text-foreground">
        {children}
    </Text>
);

export const Body = ({ children, muted = false, strong = false }: { children: ReactNode; muted?: boolean; strong?: boolean }) => (
    <Text className={clsx("text-base", strong ? "font-medium" : "font-normal", muted ? "text-muted-foreground" : "text-foreground")}>
        {children}
    </Text>
);

export const Small = ({ children }: { children: ReactNode }) => (
    <Text className="text-sm font-normal text-muted-foreground">{children}</Text>
);

/** An address that stays on one line. When it is too long the middle goes, because its start and its end say whose it is. */
export const Email = ({ children }: { children: string }) => (
    <Text numberOfLines={1} ellipsizeMode="middle" className="text-sm font-normal text-muted-foreground">
        {children}
    </Text>
);

/** A heading that sits close to what it names, with clear space above it. */
export const Section = ({ title, help, children }: { title?: string; help?: string; children: ReactNode }) => (
    <View className="gap-3 pt-3">
        {title ? (
            <View className="gap-1">
                <Heading>{title}</Heading>
                {help ? <Body muted>{help}</Body> : null}
            </View>
        ) : null}
        {children}
    </View>
);

/** A card for something to read, a small form or a decision. Never a card inside a card. */
export const Card = ({ children }: { children: ReactNode }) => <View className="gap-4 rounded-panel bg-surface p-4">{children}</View>;

const hasIcon = (child: ReactNode) => isValidElement<{ icon?: unknown }>(child) && Boolean(child.props.icon);

/** One list of rows. The thin line between them starts where the words start. */
export function Group({ children, inCard = false }: { children: ReactNode; /** Already on a card, so the list is white. */ inCard?: boolean }) {
    return (
        <View className={clsx("overflow-hidden rounded-panel", inCard ? "bg-paper" : "bg-surface")}>
            {Children.toArray(children).map((child, index) => (
                <View key={index}>
                    {index > 0 ? <View className={clsx("h-px bg-border", hasIcon(child) ? "ml-13" : "ml-4")} /> : null}
                    {child}
                </View>
            ))}
        </View>
    );
}

/** Something to read in a Group: a small name with its value under it. */
export const Fact = ({ label, children }: { label: string; children: string }) => (
    <View className="px-4 py-3">
        <Small>{label}</Small>
        <Body>{children}</Body>
    </View>
);

interface RowProps {
    label: string;
    detail?: string;
    icon?: IconName;
    /** A picture in place of the icon. */
    leading?: ReactNode;
    /** A few letters at the end of the line, such as "6 of 15". */
    value?: string;
    /** Adds something new, so its words are green. */
    adds?: boolean;
    danger?: boolean;
    /** Does something here and opens no page, so it has no arrow. */
    acts?: boolean;
    disabled?: boolean;
    /** When screen readers should hear more than what is written. */
    accessibilityLabel?: string;
    onPress?(): void;
    children?: ReactNode;
}

/** A line in a Group. Opens something when onPress is given. */
export function Row({ label, detail, icon, leading, value, adds = false, danger = false, acts = false, disabled = false, accessibilityLabel, onPress, children }: RowProps) {
    // With large text there is no room beside the words, so the value goes under them.
    const under = useWindowDimensions().fontScale > LARGE_TEXT;
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled }}
            disabled={!onPress || disabled}
            onPress={onPress}
            className={clsx("min-h-14 flex-row items-center gap-3 px-4 py-3", onPress && "active:bg-soft", disabled && "opacity-50")}
        >
            {leading ?? (icon ? <Icon name={icon} color={danger ? "destructive" : adds ? "primary" : "mutedForeground"} /> : null)}
            <View className="flex-1">
                <Text className={clsx("text-base", adds ? "font-medium text-primary" : "font-normal", danger ? "text-destructive" : !adds && "text-foreground")}>{label}</Text>
                {value && under ? <Text className="text-base font-normal text-muted-foreground">{value}</Text> : null}
                {detail ? <Small>{detail}</Small> : null}
                {children}
            </View>
            {value && !under ? (
                <Text numberOfLines={1} className="max-w-[60%] shrink-0 text-right text-base font-normal text-muted-foreground">
                    {value}
                </Text>
            ) : null}
            {onPress && !danger && !adds && !acts ? <Icon name="caret-right" color="control" size={18} /> : null}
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
            className={clsx("min-h-13 flex-row items-center justify-center gap-2 rounded-control px-5 py-3", look.box, inactive && "opacity-50")}
        >
            {busy ? <ActivityIndicator color={colors[look.icon]} /> : icon ? <Icon name={icon} color={look.icon} /> : null}
            {over ? (
                <>
                    <View className="flex-1">
                        <Text className={clsx("text-sm font-normal", look.text)}>{over}</Text>
                        <Text className={clsx("text-base font-medium", look.text)}>{label}</Text>
                    </View>
                    <Icon name="arrow-right" color={look.icon} />
                </>
            ) : (
                <Text className={clsx("shrink text-center text-base font-medium", look.text)}>{label}</Text>
            )}
        </Press>
    );
}

/** The message box: one line that grows, with the send button beside it. */
export function Composer({ label, sendLabel, value, onChangeText, onSend, busy }: { label: string; sendLabel: string; value: string; onChangeText(text: string): void; onSend(): void; busy: boolean }) {
    return (
        <View className="flex-row items-end gap-2">
            <TextInput
                accessibilityLabel={label}
                placeholder={label}
                placeholderTextColor={colors.placeholder}
                value={value}
                onChangeText={onChangeText}
                multiline
                rows={1}
                maxLength={2000}
                className="max-h-32 min-h-12 flex-1 rounded-control border border-control bg-paper px-4 py-3 text-base font-normal text-foreground outline-none"
            />
            <IconButton kind="primary" icon="paper-plane-right-fill" label={sendLabel} busy={busy} disabled={!value.trim()} onPress={onSend} />
        </View>
    );
}

/** One short line about what to change in a form. A field has the sign in itself, a list of choices has it before the words. */
export const FormError = ({ children, sign = false }: { children: string; sign?: boolean }) => (
    <Enter entering={FadeIn.duration(motion.normal)}>
        <View accessibilityLiveRegion="polite" className="flex-row gap-2">
            {sign ? <ErrorSign /> : null}
            <Text className="flex-1 text-sm font-normal text-foreground">{children}</Text>
        </View>
    </Enter>
);

export const ErrorSign = () => <Icon name="warning-circle-fill" color="destructive" size={20} />;

/** To bring a field into view and open the keyboard: `useRef<FieldRef>(null)`. */
export type FieldRef = ComponentRef<typeof TextInput>;

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className" | "placeholder"> & { label: string; /** An example or a hint. It goes away while typing, so what people must know is in `help`. */ placeholder: string; error?: string | null; help?: string; optional?: boolean; icon?: IconName; /** For a short code. */ large?: boolean; /** For a password. The eye shows what was typed. */ secret?: boolean };

export function TextField({ label, error, help, optional = false, icon, large = false, secret = false, onFocus, onBlur, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    const [shown, setShown] = useState(false);
    return (
        <View className="gap-2">
            <Text className="text-sm font-medium text-foreground">
                {label}
                {optional ? <Text className="font-normal text-muted-foreground"> ({t("common.optional")})</Text> : null}
            </Text>
            <View
                className={clsx(
                    "flex-row items-center gap-3 rounded-control border bg-paper px-4",
                    large ? "min-h-16" : "min-h-13",
                    error ? "border-2 border-destructive" : focused ? "border-2 border-primary" : "border-control",
                )}
            >
                {icon ? <Icon name={icon} color="mutedForeground" /> : null}
                <TextInput
                    accessibilityLabel={label}
                    accessibilityHint={error ?? help}
                    aria-invalid={Boolean(error)}
                    placeholderTextColor={colors.placeholder}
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
                        large ? "text-2xl font-medium tracking-widest" : "text-base font-normal",
                        input.multiline && "min-h-24",
                    )}
                    textAlignVertical={input.multiline ? "top" : "center"}
                    {...(secret && { secureTextEntry: !shown, autoCapitalize: "none", autoCorrect: false })}
                    {...input}
                />
                {error ? <ErrorSign /> : null}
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
    options: { value: T; label: string; help?: string }[];
    value: T | null;
    onChange(value: T): void;
    inCard?: boolean;
}

/** The phone's own way to choose one from a list: a ring before each line, with a dot in the chosen one. It answers at once, without a movement. */
export function Choices<T extends string>({ options, value, onChange, inCard }: ChoiceProps<T>) {
    return (
        <View accessibilityRole="radiogroup">
            <Group inCard={inCard}>
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            aria-checked={selected}
                            onPress={() => onChange(option.value)}
                            className="min-h-14 flex-row items-center gap-4 px-4 py-3 active:bg-soft"
                        >
                            <View className={clsx("h-5 w-5 items-center justify-center rounded-full border-2", selected ? "border-primary" : "border-control")}>
                                {selected ? <View className="rounded-full bg-primary" style={styles.dot} /> : null}
                            </View>
                            <View className="flex-1">
                                <Text className="text-base font-normal text-foreground">{option.label}</Text>
                                {option.help ? <Small>{option.help}</Small> : null}
                            </View>
                        </Pressable>
                    );
                })}
            </Group>
        </View>
    );
}

/** Short choices side by side. They slide when there are too many for the screen. */
export function Chips<T extends string>({ label, options, value, onChange, onMap = false }: { label: string; options: { value: T; label: string }[]; value: T; onChange(value: T): void; /** White, over a map. */ onMap?: boolean }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="px-4" keyboardShouldPersistTaps="handled">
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
                            className="min-h-12 justify-center active:opacity-60"
                        >
                            {/* Lower than the place that can be pressed. */}
                            <View className={clsx("min-h-9 justify-center rounded-control px-4", selected ? "bg-primary" : onMap ? "bg-paper" : "bg-surface")}>
                                <Text className={clsx("text-sm font-medium", selected ? "text-on-primary" : "text-foreground")}>{option.label}</Text>
                            </View>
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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0 rounded-control bg-soft" contentContainerClassName="min-w-full" keyboardShouldPersistTaps="handled">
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
                            className="min-h-12 grow items-center justify-center px-4 active:opacity-60"
                        >
                            <Text className={clsx("text-sm font-medium", selected ? "text-foreground" : "text-muted-foreground")}>{option.label}</Text>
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
            className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-soft"
        >
            <Icon name={value ? "check-square-fill" : "square"} color={value ? "primary" : "control"} />
            <Text className="flex-1 text-base font-normal text-foreground">{label}</Text>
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
                className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-soft"
            >
                {icon ? <Icon name={icon} color="mutedForeground" /> : null}
                <Text className="flex-1 text-base font-normal text-foreground">{title}</Text>
                <Turn on={open}>
                    <Icon name="caret-down" color="control" size={18} />
                </Turn>
            </Pressable>
            {open ? (
                <Enter entering={startsOpen ? undefined : FadeIn.duration(motion.normal)}>
                    <View className="gap-4 px-4 pb-5 pt-1">{children}</View>
                </Enter>
            ) : null}
        </View>
    );
}

export const statusIcons: Record<DisplayStatus, IconName> = {
    todo: "circle",
    ok: "check-circle",
    no_proof: "chat-circle-text",
    warning: "warning-circle",
    problem: "warning",
    not_applicable: "minus-circle",
};

/** Always a word and an icon, in the colour of the text. Only a problem is red. */
export function StatusLabel({ status }: { status: DisplayStatus }) {
    const problem = status === "problem";
    return (
        <View className="flex-row items-center gap-2">
            <Icon name={statusIcons[status]} color={problem ? "destructive" : "mutedForeground"} size={20} />
            <Text className={clsx("text-sm font-medium", problem ? "text-destructive" : "text-muted-foreground")}>{t(`status.${status}`)}</Text>
        </View>
    );
}

interface NoticeProps {
    children: ReactNode;
    icon?: IconName;
    /** problem: pale red, only for something wrong with the land or the listing. warning: a sign before the words. */
    tone?: "info" | "warning" | "problem";
}

export function Notice({ children, icon, tone = "info" }: NoticeProps) {
    const problem = tone === "problem";
    const sign = icon ?? (problem ? "warning" : tone === "info" ? undefined : "warning-circle");
    return (
        <View accessibilityLiveRegion="polite" className={clsx("flex-row gap-3 rounded-panel p-4", problem ? "bg-destructive-soft" : "bg-surface")}>
            {/* As high as the first line of the words. */}
            {sign ? <Icon name={sign} color={problem ? "destructive" : tone === "warning" ? "foreground" : "mutedForeground"} /> : null}
            <Text className="flex-1 text-base font-normal text-foreground">{children}</Text>
        </View>
    );
}

/** Nothing is here yet: what will be, in plain words on the page. */
export const EmptyState = ({ title, body, icon, children }: { title: string; body?: string; icon?: IconName; /** A photo in place of the icon. */ children?: ReactNode }) => (
    <View className="items-center gap-4 py-6">
        {children ? <View className="w-full overflow-hidden rounded-panel">{children}</View> : icon ? <Icon name={icon} color="mutedForeground" size={40} /> : null}
        <View className="items-center gap-1 px-4">
            <Text className="text-center text-lg font-semibold text-foreground">{title}</Text>
            {body ? <Text className="text-center text-base font-normal text-muted-foreground">{body}</Text> : null}
        </View>
    </View>
);

interface ErrorNoteProps {
    /** Why it did not work. Without it, only that it did not. */
    children?: string;
    onRetry?(): void;
    /** Already on a card. */
    inCard?: boolean;
    /** Only no internet. That is not a fault, so the sign is grey. */
    offline?: boolean;
}

/** Something that was pressed did not work. It is said next to what was pressed. The pale red is kept for a problem with land. */
export const ErrorNote = ({ children, onRetry, inCard = false, offline = false }: ErrorNoteProps) => (
    <Enter entering={FadeIn.duration(motion.normal)}>
        <View accessibilityLiveRegion="polite" className={clsx("flex-row gap-3", !inCard && "rounded-panel bg-surface px-4 py-3")}>
            <Icon name={offline ? "wifi-slash" : "warning-circle-fill"} color={offline ? "mutedForeground" : "destructive"} />
            <View className="flex-1">
                <Body>{children ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}</Body>
                {onRetry ? (
                    <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-12 justify-center self-start active:opacity-60">
                        <Text className="text-base font-medium text-primary">{t("common.tryAgain")}</Text>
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

/** A page that could not be shown: a plain sign, a few words and a way to try again, in the middle. */
export function ErrorState({ offline = false, old = false, onRetry }: ErrorStateProps) {
    if (old) return <ErrorNote offline={offline} onRetry={onRetry}>{t("common.old")}</ErrorNote>;
    return (
        <Enter entering={FadeIn.duration(motion.normal)}>
            <View accessibilityLiveRegion="polite" className="items-center gap-5 py-10">
                <EmptyState icon={offline ? "wifi-slash" : "warning-circle"} title={t(offline ? "common.offlineTitle" : "common.errorTitle")} body={t(offline ? "common.offlineBody" : "common.errorBody")} />
                {onRetry ? <Button kind="secondary" label={t("common.tryAgain")} onPress={onRetry} /> : null}
            </View>
        </Enter>
    );
}

const styles = StyleSheet.create({ icon: { flexShrink: 0 }, dot: { width: 10, height: 10 }, tray: { position: "absolute", left: 0, top: 4, bottom: 4, borderRadius: radii.control - 4, backgroundColor: colors.paper, ...lift } });
