import Ionicons from "@expo/vector-icons/Ionicons";
import { clsx } from "clsx";
import { router } from "expo-router";
import { Children, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

export type IconName = ComponentProps<typeof Ionicons>["name"];
export type Color = keyof typeof colors;

export const Icon = ({ name, color = "foreground", size = 24 }: { name: IconName; color?: Color; size?: number }) => (
    <Ionicons name={name} size={size} color={colors[color]} aria-hidden importantForAccessibility="no" />
);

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
    /** For conversations: opens at the newest message and stays there. */
    startAtEnd?: boolean;
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

export function Screen({ children, title, back = false, onBack, footer, top, startAtEnd = false }: ScreenProps) {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    return (
        <SafeAreaView className="flex-1 bg-background" edges={footer ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                <View className="w-full max-w-[640px] flex-1 self-center">
                    {back || onBack ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={onBack ?? goBack}
                            className="min-h-12 flex-row items-center gap-1 self-start pl-3 pr-5 active:opacity-60"
                        >
                            <Icon name="chevron-back" color="primary" />
                            <Text className="text-base font-sans-semibold text-primary">{t("common.back")}</Text>
                        </Pressable>
                    ) : null}
                    <ScrollView
                        ref={scroll}
                        onContentSizeChange={startAtEnd ? () => scroll.current?.scrollToEnd({ animated: false }) : undefined}
                        className="flex-1"
                        contentContainerClassName={clsx("px-5 pb-12", back || onBack ? "pt-2" : "pt-6")} keyboardShouldPersistTaps="handled">
                        {top}
                        {title ? <Title>{title}</Title> : null}
                        <View className={clsx("gap-5", title && "pt-4")}>{children}</View>
                    </ScrollView>
                    {footer ? <View className="gap-2 border-t border-border bg-card px-5 py-3">{footer}</View> : null}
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
    <Text accessibilityRole="header" aria-level={2} className="text-lg font-sans-bold text-foreground">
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

/** A heading that sits close to what it names. */
export const Section = ({ title, children }: { title?: string; children: ReactNode }) => (
    <View className="gap-3 pt-3">
        {title ? <Heading>{title}</Heading> : null}
        {children}
    </View>
);

export const Card = ({ children }: { children: ReactNode }) => <View className="gap-3 rounded-panel bg-card p-4">{children}</View>;

/** Rows in one panel, with a line between them. */
export function Group({ children }: { children: ReactNode }) {
    return (
        <View className="overflow-hidden rounded-panel bg-card">
            {Children.toArray(children).map((child, index) => (
                <View key={index} className={clsx(index > 0 && "border-t border-border")}>
                    {child}
                </View>
            ))}
        </View>
    );
}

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
            className={clsx("min-h-16 flex-row items-center gap-4 px-4 py-3", onPress && "active:bg-primary-soft", disabled && "opacity-50")}
        >
            {leading ?? (icon ? <Icon name={icon} color={danger ? "destructive" : (iconColor ?? "primary")} /> : null)}
            <View className="flex-1 gap-1">
                <Text className={clsx("text-base font-sans-semibold", danger ? "text-destructive" : "text-foreground")}>{label}</Text>
                {detail ? <Small>{detail}</Small> : null}
                {children}
            </View>
            {onPress && !danger ? <Icon name="chevron-forward" color="control" size={20} /> : null}
        </Pressable>
    );
}

interface ButtonProps {
    label: string;
    onPress(): void;
    /** One primary button on each screen. */
    kind?: "primary" | "secondary" | "quiet" | "danger" | "onGreen" | "onGreenQuiet";
    icon?: IconName;
    disabled?: boolean;
    busy?: boolean;
}

const buttonLook: Record<NonNullable<ButtonProps["kind"]>, { box: string; text: string; icon: Color }> = {
    primary: { box: "bg-primary active:opacity-85", text: "text-on-primary", icon: "onPrimary" },
    secondary: { box: "border border-control bg-card active:bg-primary-soft", text: "text-primary", icon: "primary" },
    quiet: { box: "active:bg-primary-soft", text: "text-primary", icon: "primary" },
    danger: { box: "active:bg-destructive-soft", text: "text-destructive", icon: "destructive" },
    onGreen: { box: "bg-on-primary active:opacity-85", text: "text-primary", icon: "primary" },
    onGreenQuiet: { box: "border border-on-primary active:opacity-70", text: "text-on-primary", icon: "onPrimary" },
};

export function Button({ label, onPress, kind = "primary", icon, disabled = false, busy = false }: ButtonProps) {
    const inactive = disabled || busy;
    const look = buttonLook[kind];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: inactive, busy }}
            disabled={inactive}
            onPress={onPress}
            className={clsx("min-h-14 flex-row items-center justify-center gap-2 rounded-control px-5 py-3", look.box, inactive && "opacity-50")}
        >
            {busy ? <ActivityIndicator color={colors[look.icon]} /> : icon ? <Icon name={icon} color={look.icon} /> : null}
            <Text className={clsx("shrink text-center text-base font-sans-bold", look.text)}>{label}</Text>
        </Pressable>
    );
}

/** The message box: one line that grows, with the send button beside it. */
export function Composer({ label, sendLabel, value, onChangeText, onSend, busy }: { label: string; sendLabel: string; value: string; onChangeText(text: string): void; onSend(): void; busy: boolean }) {
    const inactive = busy || !value.trim();
    return (
        <View className="flex-row items-end gap-2">
            <TextInput
                accessibilityLabel={label}
                placeholder={label}
                placeholderTextColor={colors.mutedForeground}
                value={value}
                onChangeText={onChangeText}
                multiline
                rows={1}
                maxLength={2000}
                className="max-h-32 min-h-14 flex-1 rounded-control border border-control bg-card px-4 py-3.5 text-base font-sans text-foreground outline-none"
            />
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={sendLabel}
                accessibilityState={{ disabled: inactive, busy }}
                disabled={inactive}
                onPress={onSend}
                className={clsx("h-14 w-14 items-center justify-center rounded-control bg-primary active:opacity-85", inactive && "opacity-50")}
            >
                {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Icon name="send" color="onPrimary" size={22} />}
            </Pressable>
        </View>
    );
}

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className"> & { label: string; error?: string | null; help?: string; optional?: boolean };

export function TextField({ label, error, help, optional = false, onFocus, onBlur, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    return (
        <View className="gap-2">
            <Text className="text-base font-sans-semibold text-foreground">
                {label}
                {optional ? <Text className="font-sans text-muted-foreground"> ({t("common.optional")})</Text> : null}
            </Text>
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
                    "min-h-14 rounded-control border bg-card px-4 py-3 text-base font-sans text-foreground outline-none",
                    error ? "border-destructive" : focused ? "border-primary bg-primary-soft" : "border-control",
                    input.multiline && "min-h-24",
                )}
                textAlignVertical={input.multiline ? "top" : "center"}
                {...input}
            />
            {error ? (
                <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
                    <Icon name="alert-circle" color="destructive" size={18} />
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
                            "min-h-14 flex-row items-center gap-3 rounded-control border px-4 py-3 active:bg-primary-soft",
                            selected ? "border-primary bg-primary-soft" : "border-control bg-card",
                        )}
                    >
                        {option.icon ? <Icon name={option.icon} color={option.iconColor ?? "primary"} /> : null}
                        <View className="flex-1">
                            <Text className="text-base font-sans-semibold text-foreground">{option.label}</Text>
                            {option.help ? <Small>{option.help}</Small> : null}
                        </View>
                        <Icon name={selected ? "checkmark-circle" : "ellipse-outline"} color={selected ? "primary" : "control"} />
                    </Pressable>
                );
            })}
        </View>
    );
}

/** Two or three ways to see the same thing. */
export function Segments<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange(value: T): void }) {
    return (
        <View accessibilityRole="tablist" className="flex-row rounded-control border border-control bg-card">
            {options.map((option) => {
                const selected = option.value === value;
                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole="tab"
                        accessibilityState={{ selected }}
                        aria-selected={selected}
                        onPress={() => onChange(option.value)}
                        className={clsx("min-h-12 flex-1 items-center justify-center rounded-control px-3", selected ? "bg-primary" : "active:bg-primary-soft")}
                    >
                        <Text className={clsx("text-base font-sans-semibold", selected ? "text-on-primary" : "text-primary")}>{option.label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange(value: boolean): void }) {
    return (
        <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: value }}
            aria-checked={value}
            onPress={() => onChange(!value)}
            className="min-h-14 flex-row items-center gap-4 px-4 py-3 active:bg-primary-soft"
        >
            <Icon name={value ? "checkbox" : "square-outline"} color={value ? "primary" : "control"} />
            <Text className="flex-1 text-base font-sans text-foreground">{label}</Text>
        </Pressable>
    );
}

/** Extra detail that stays closed until someone wants it. */
export function Disclosure({ title, children, open: startsOpen = false }: { title: string; children: ReactNode; open?: boolean }) {
    const [open, setOpen] = useState(startsOpen);
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                onPress={() => setOpen(!open)}
                className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-primary-soft"
            >
                <Text className="flex-1 text-base font-sans-semibold text-foreground">{title}</Text>
                <Icon name={open ? "chevron-up" : "chevron-down"} color="control" size={20} />
            </Pressable>
            {open ? <View className="gap-3 px-4 pb-4">{children}</View> : null}
        </View>
    );
}

export const statusLook: Record<DisplayStatus, { icon: IconName; color: Color; text: string }> = {
    todo: { icon: "ellipse-outline", color: "mutedForeground", text: "text-muted-foreground" },
    ok: { icon: "checkmark-circle", color: "success", text: "text-success" },
    no_proof: { icon: "chatbubble-ellipses", color: "warning", text: "text-warning" },
    warning: { icon: "alert-circle", color: "warning", text: "text-warning" },
    problem: { icon: "warning", color: "destructive", text: "text-destructive" },
    not_applicable: { icon: "remove-circle", color: "mutedForeground", text: "text-muted-foreground" },
};

/** Always a word and an icon, never colour alone. */
export function StatusLabel({ status }: { status: DisplayStatus }) {
    const look = statusLook[status];
    return (
        <View className="flex-row items-center gap-2">
            <Icon name={look.icon} color={look.color} size={18} />
            <Text className={clsx("text-sm font-sans-semibold", look.text)}>{t(`status.${status}`)}</Text>
        </View>
    );
}

type Tone = "info" | "warning" | "problem";
const noticeLook: Record<Tone, { box: string; color: Color; icon: IconName }> = {
    info: { box: "bg-primary-soft", color: "primary", icon: "information-circle" },
    warning: { box: "bg-warning-soft", color: "warning", icon: "alert-circle" },
    problem: { box: "bg-destructive-soft", color: "destructive", icon: "warning" },
};

export function Notice({ children, icon, tone = "info" }: { children: ReactNode; icon?: IconName; tone?: Tone }) {
    const look = noticeLook[tone];
    return (
        <View accessibilityLiveRegion="polite" className={clsx("flex-row gap-3 rounded-control p-4", look.box)}>
            <Icon name={icon ?? look.icon} color={look.color} />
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
        <View className="items-center gap-3 rounded-panel bg-card px-5 py-10">
            {children}
            <Text className="text-center text-lg font-sans-bold text-foreground">{title}</Text>
            {body ? <Text className="text-center text-base font-sans text-muted-foreground">{body}</Text> : null}
        </View>
    );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?(): void }) {
    return (
        <View className="gap-3">
            <Notice tone="problem">{message ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}</Notice>
            {onRetry ? <Button kind="secondary" label={t("common.tryAgain")} onPress={onRetry} /> : null}
        </View>
    );
}
