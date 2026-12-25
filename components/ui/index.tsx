import { clsx } from "clsx";
import { router } from "expo-router";
import { Children, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { iconPaths } from "@/components/ui/icons";
import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

export type IconName = keyof typeof iconPaths;
export type Color = keyof typeof colors;

/** One set of icons, Phosphor. Lines for things you can do, filled for a status or the open tab. */
export const Icon = ({ name, color = "foreground", size = 24 }: { name: IconName; color?: Color; size?: number }) => (
    <Svg width={size} height={size} viewBox="0 0 256 256" aria-hidden importantForAccessibility="no-hide-descendants">
        <Path d={iconPaths[name]} fill={colors[color]} />
    </Svg>
);

interface IconButtonProps {
    icon: IconName;
    /** Said by screen readers, because there is no word to see. Only for actions everyone knows. */
    label: string;
    onPress(): void;
    /** Plain, white on top of a photo, filled, or with an edge. */
    kind?: "plain" | "onPhoto" | "primary" | "outline";
    disabled?: boolean;
    busy?: boolean;
    expanded?: boolean;
}

const iconButtonLook: Record<NonNullable<IconButtonProps["kind"]>, { box: string; color: Color }> = {
    plain: { box: "h-12 w-12 rounded-full active:bg-surface", color: "foreground" },
    onPhoto: { box: "h-12 w-12 rounded-full bg-background active:bg-surface", color: "foreground" },
    primary: { box: "h-14 w-14 rounded-full bg-primary active:opacity-85", color: "onPrimary" },
    outline: { box: "h-14 w-14 rounded-control border border-control bg-background active:bg-surface", color: "foreground" },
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
    /** A photo from edge to edge above the title, with the back button on it. */
    photo?: ReactNode;
    /** A small title beside the back button that never scrolls away, for conversations. */
    bar?: string;
    /** On the right of the bar. */
    action?: ReactNode;
    /** Stays under the bar, for example tabs. */
    under?: ReactNode;
    /** For conversations: opens at the newest message and stays there. */
    startAtEnd?: boolean;
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

export function Screen({ children, title, back = false, onBack, footer, top, photo, bar, action, under, startAtEnd = false }: ScreenProps) {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    // Where the large title ends. After it scrolls away, a small one takes its place in the bar.
    const titleEnd = useRef(Infinity);
    const [passed, setPassed] = useState(false);
    // Always a function: on the web a handler that is added after loading is never called.
    const toEnd = () => {
        if (startAtEnd) scroll.current?.scrollToEnd({ animated: false });
    };
    const hasBack = back || Boolean(onBack);
    const small = bar ?? (passed && hasBack ? title : undefined);
    const backButton = <IconButton icon="arrow-left" label={t("common.back")} kind={photo ? "onPhoto" : "plain"} onPress={onBack ?? goBack} />;
    return (
        <SafeAreaView className="flex-1 bg-background" edges={footer ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                <View className="w-full max-w-[640px] flex-1 self-center">
                    {hasBack && !photo ? (
                        <View className={clsx("min-h-14 flex-row items-center gap-1 px-3", small && !under && "border-b border-border")}>
                            {backButton}
                            <Text numberOfLines={1} className="flex-1 text-base font-sans-semibold text-foreground">
                                {small}
                            </Text>
                            {action}
                        </View>
                    ) : null}
                    {under ? <View className="px-6">{under}</View> : null}
                    <ScrollView
                        ref={scroll}
                        onContentSizeChange={toEnd}
                        onLayout={toEnd}
                        onScroll={({ nativeEvent }) => setPassed(nativeEvent.contentOffset.y > titleEnd.current)}
                        scrollEventThrottle={32}
                        className="flex-1"
                        contentContainerClassName="pb-16"
                        keyboardShouldPersistTaps="handled"
                    >
                        {photo}
                        <View className={clsx("px-6", photo || bar || !hasBack ? "pt-6" : "pt-2")}>
                            {top}
                            {title ? (
                                <View onLayout={({ nativeEvent: { layout } }) => (titleEnd.current = layout.y + layout.height)}>
                                    <Title>{title}</Title>
                                </View>
                            ) : null}
                            <View className={clsx("gap-6", title && "pt-4")}>{children}</View>
                        </View>
                    </ScrollView>
                    {photo && hasBack ? <View className="absolute left-4 top-4">{backButton}</View> : null}
                    {footer ? <View className="gap-2 border-t border-border bg-background px-6 py-4">{footer}</View> : null}
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

export const Title = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" aria-level={1} className="text-2xl font-sans-bold text-foreground">
        {children}
    </Text>
);

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" aria-level={2} className="text-lg font-sans-semibold text-foreground">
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

/** The one kind of panel. For a small form or a decision, never for a list. */
export const Card = ({ children }: { children: ReactNode }) => <View className="gap-4 rounded-panel bg-surface p-5">{children}</View>;

/** Rows on the page itself, with a thin line between them. */
export function Group({ children }: { children: ReactNode }) {
    return (
        <View>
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
    <View className="gap-1 py-4">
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

/** A line in a Group. Opens something when onPress is given. */
export function Row({ label, detail, icon, iconColor, leading, danger = false, disabled = false, onPress, children }: RowProps) {
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityState={{ disabled }}
            disabled={!onPress || disabled}
            onPress={onPress}
            className={clsx("-mx-3 min-h-16 flex-row items-center gap-4 rounded-control px-3 py-4", onPress && "active:bg-surface", disabled && "opacity-50")}
        >
            {leading ?? (icon ? <Icon name={icon} color={danger ? "destructive" : (iconColor ?? "foreground")} /> : null)}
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
    kind?: "primary" | "secondary" | "quiet" | "danger" | "onGreen" | "onGreenQuiet";
    icon?: IconName;
    disabled?: boolean;
    busy?: boolean;
}

const buttonLook: Record<NonNullable<ButtonProps["kind"]>, { box: string; text: string; icon: Color }> = {
    primary: { box: "bg-primary active:opacity-85", text: "text-on-primary", icon: "onPrimary" },
    secondary: { box: "border border-control bg-background active:bg-surface", text: "text-foreground", icon: "foreground" },
    quiet: { box: "active:bg-surface", text: "text-primary", icon: "primary" },
    danger: { box: "active:bg-destructive-soft", text: "text-destructive", icon: "destructive" },
    onGreen: { box: "bg-on-primary active:opacity-85", text: "text-primary", icon: "primary" },
    onGreenQuiet: { box: "border border-on-primary active:opacity-70", text: "text-on-primary", icon: "onPrimary" },
};

export function Button({ label, over, onPress, kind = "primary", icon, disabled = false, busy = false }: ButtonProps) {
    const inactive = disabled || busy;
    const look = buttonLook[kind];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: inactive, busy }}
            disabled={inactive}
            onPress={onPress}
            className={clsx("min-h-14 flex-row items-center justify-center gap-3 rounded-control px-5 py-3", look.box, inactive && "opacity-50")}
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
        </Pressable>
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
                className="max-h-32 min-h-14 flex-1 rounded-control border border-control bg-background px-4 py-3.5 text-base font-sans text-foreground outline-none"
            />
            <IconButton kind="primary" icon="paper-plane-right-fill" label={sendLabel} busy={busy} disabled={!value.trim()} onPress={onSend} />
        </View>
    );
}

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className"> & { label: string; error?: string | null; help?: string; optional?: boolean; icon?: IconName; /** For a short code. */ large?: boolean };

export function TextField({ label, error, help, optional = false, icon, large = false, onFocus, onBlur, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    return (
        <View className="gap-2">
            <Text className="text-base font-sans-semibold text-foreground">
                {label}
                {optional ? <Text className="font-sans text-muted-foreground"> ({t("common.optional")})</Text> : null}
            </Text>
            <View
                className={clsx(
                    "min-h-14 flex-row items-center gap-3 rounded-control border px-4",
                    error ? "border-destructive bg-background" : focused ? "border-primary bg-primary-soft" : "border-control bg-background",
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
                    {...input}
                />
            </View>
            {error ? (
                <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
                    <Icon name="warning-circle-fill" color="destructive" size={20} />
                    <Text className="flex-1 text-sm font-sans-semibold text-destructive">{error}</Text>
                </View>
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
}

export function Choices<T extends string>({ options, value, onChange }: ChoiceProps<T>) {
    return (
        <View accessibilityRole="radiogroup" className="gap-1">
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
                            "-mx-3 min-h-14 flex-row items-center gap-4 rounded-control px-3 py-4",
                            selected ? "bg-primary-soft" : "active:bg-surface",
                        )}
                    >
                        {option.icon ? <Icon name={option.icon} color={option.iconColor ?? "foreground"} /> : null}
                        <View className="flex-1 gap-1">
                            <Text className={clsx("text-base text-foreground", option.help || selected ? "font-sans-semibold" : "font-sans")}>{option.label}</Text>
                            {option.help ? <Small>{option.help}</Small> : null}
                        </View>
                        <Icon name={selected ? "check-circle-fill" : "circle"} color={selected ? "primary" : "control"} />
                    </Pressable>
                );
            })}
        </View>
    );
}

/** Short choices side by side. They slide when there are too many for the screen. */
export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange(value: T): void }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6 grow-0" contentContainerClassName="gap-2 px-6" keyboardShouldPersistTaps="handled">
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
                            className={clsx("min-h-12 justify-center rounded-full border px-5", selected ? "border-primary bg-primary" : "border-control bg-background active:bg-surface")}
                        >
                            <Text className={clsx("text-base", selected ? "font-sans-semibold text-on-primary" : "font-sans text-foreground")}>{option.label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </ScrollView>
    );
}

/** Two or three ways to see the same thing. With large text the tabs slide sideways. */
export function Segments<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange(value: T): void }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0 border-b border-border" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="tablist" className="flex-row gap-6">
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                            aria-selected={selected}
                            onPress={() => onChange(option.value)}
                            className={clsx("min-h-12 min-w-12 items-center justify-center border-b-2", selected ? "border-primary" : "border-transparent active:opacity-60")}
                        >
                            <Text className={clsx("text-base font-sans-semibold", selected ? "text-primary" : "text-muted-foreground")}>{option.label}</Text>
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
            className="-mx-3 min-h-14 flex-row items-center gap-4 rounded-control px-3 py-4 active:bg-surface"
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
                className="-mx-3 min-h-16 flex-row items-center gap-4 rounded-control px-3 py-4 active:bg-surface"
            >
                {icon ? <Icon name={icon} /> : null}
                <Text className={clsx("flex-1 text-base text-foreground", open ? "font-sans-semibold" : "font-sans")}>{title}</Text>
                <Icon name={open ? "caret-up" : "caret-down"} color="control" size={20} />
            </Pressable>
            {open ? <View className="gap-4 pb-6 pt-1">{children}</View> : null}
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

type Tone = "info" | "warning" | "problem";
const noticeLook: Record<Tone, { box: string; color: Color; icon: IconName }> = {
    info: { box: "bg-surface", color: "primary", icon: "info" },
    warning: { box: "bg-warning-soft", color: "warning", icon: "warning-circle-fill" },
    problem: { box: "bg-destructive-soft", color: "destructive", icon: "warning-fill" },
};

export function Notice({ children, icon, iconColor, tone = "info" }: { children: ReactNode; icon?: IconName; iconColor?: Color; tone?: Tone }) {
    const look = noticeLook[tone];
    return (
        <View accessibilityLiveRegion="polite" className={clsx("flex-row gap-4 rounded-control p-5", look.box)}>
            <Icon name={icon ?? look.icon} color={iconColor ?? look.color} />
            <Text className="flex-1 text-base font-sans text-foreground">{children}</Text>
        </View>
    );
}

export const Loading = () => (
    <View className="items-center gap-3 py-12">
        <ActivityIndicator color={colors.primary} size="large" />
        <Body muted>{t("common.loading")}</Body>
    </View>
);

export function EmptyState({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
    return (
        <View className="items-center gap-3 px-4 py-14">
            {children ? <View className="pb-3">{children}</View> : null}
            <Text className="text-center text-xl font-sans-semibold text-foreground">{title}</Text>
            {body ? <Text className="text-center text-base font-sans text-muted-foreground">{body}</Text> : null}
        </View>
    );
}

/** Something in the app went wrong. The red panel is kept for a problem with land. */
export function ErrorState({ message, onRetry }: { message?: string; onRetry?(): void }) {
    return (
        <View className="gap-3">
            <Notice icon="warning-circle" iconColor="destructive">{message ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}</Notice>
            {onRetry ? <Button kind="secondary" label={t("common.tryAgain")} onPress={onRetry} /> : null}
        </View>
    );
}
