import Ionicons from "@expo/vector-icons/Ionicons";
import { clsx } from "clsx";
import { router } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";

export type IconName = ComponentProps<typeof Ionicons>["name"];
type Color = keyof typeof colors;

export const Icon = ({ name, color = "foreground", size = 22 }: { name: IconName; color?: Color; size?: number }) => (
    <Ionicons name={name} size={size} color={colors[color]} accessible={false} />
);

export function Screen({ children, title, back = false, footer }: { children: ReactNode; title?: string; back?: boolean; footer?: ReactNode }) {
    return (
        <SafeAreaView className="flex-1 bg-background" edges={["top", "left", "right"]}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                <View className="w-full max-w-[640px] flex-1 self-center">
                    {back ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
                            className="min-h-12 flex-row items-center gap-1 self-start px-4"
                        >
                            <Icon name="chevron-back" />
                            <Text className="text-base font-sans-semibold text-primary">{t("common.back")}</Text>
                        </Pressable>
                    ) : null}
                    <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-30 pt-3" keyboardShouldPersistTaps="handled">
                        {title ? (
                            <Text accessibilityRole="header" className="text-3xl font-sans-bold text-primary">
                                {title}
                            </Text>
                        ) : null}
                        {children}
                    </ScrollView>
                    {footer}
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" className="text-lg font-sans-bold text-primary">
        {children}
    </Text>
);

export const Body = ({ children, muted = false }: { children: ReactNode; muted?: boolean }) => (
    <Text className={clsx("text-base leading-6 font-sans-medium", muted ? "text-muted-foreground" : "text-primary")}>{children}</Text>
);

export const Card = ({ children }: { children: ReactNode }) => (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">{children}</View>
);

interface ButtonProps {
    label: string;
    onPress(): void;
    kind?: "primary" | "secondary" | "danger";
    icon?: IconName;
    disabled?: boolean;
    busy?: boolean;
}

export function Button({ label, onPress, kind = "primary", icon, disabled = false, busy = false }: ButtonProps) {
    const inactive = disabled || busy;
    const color: Color = kind === "danger" ? "destructive" : "primary";
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: inactive, busy }}
            disabled={inactive}
            onPress={onPress}
            className={clsx(
                "min-h-14 flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3",
                kind === "primary" ? "bg-accent" : "border border-primary/20 bg-card",
                inactive && "opacity-50",
            )}
        >
            {busy ? <ActivityIndicator color={colors.primary} /> : icon ? <Icon name={icon} color={color} /> : null}
            <Text className={clsx("shrink text-center text-base font-sans-bold", kind === "danger" ? "text-destructive" : "text-primary")}>
                {label}
            </Text>
        </Pressable>
    );
}

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className"> & { label: string; error?: string | null; help?: string; optional?: boolean };

export function TextField({ label, error, help, optional = false, ...input }: FieldProps) {
    return (
        <View className="gap-2">
            <Text className="text-base font-sans-semibold text-primary">
                {label}
                {optional ? <Text className="font-sans-medium text-muted-foreground"> ({t("common.optional")})</Text> : null}
            </Text>
            <TextInput
                accessibilityLabel={label}
                placeholderTextColor={colors.mutedForeground}
                className={clsx(
                    "min-h-14 rounded-2xl border bg-background px-4 py-3 text-base font-sans-medium text-primary",
                    error ? "border-destructive" : "border-primary/30",
                    input.multiline && "min-h-24",
                )}
                textAlignVertical={input.multiline ? "top" : "center"}
                {...input}
            />
            {error ? (
                <Text accessibilityLiveRegion="polite" className="text-sm font-sans-semibold text-destructive">
                    {error}
                </Text>
            ) : help ? (
                <Text className="text-sm font-sans-medium text-muted-foreground">{help}</Text>
            ) : null}
        </View>
    );
}

interface ChoiceProps<T extends string> {
    options: { value: T; label: string; help?: string; icon?: IconName }[];
    value: T | null;
    onChange(value: T): void;
    multiple?: boolean;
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
                        onPress={() => onChange(option.value)}
                        className={clsx(
                            "min-h-14 flex-row items-center gap-3 rounded-2xl border px-4 py-3",
                            selected ? "border-primary bg-muted" : "border-primary/20 bg-card",
                        )}
                    >
                        <Icon name={selected ? "radio-button-on" : "radio-button-off"} />
                        <View className="flex-1">
                            <Text className="text-base font-sans-bold text-primary">{option.label}</Text>
                            {option.help ? <Text className="text-sm font-sans-medium text-muted-foreground">{option.help}</Text> : null}
                        </View>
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
            onPress={() => onChange(!value)}
            className="min-h-12 flex-row items-center gap-3"
        >
            <Icon name={value ? "checkbox" : "square-outline"} />
            <Text className="flex-1 text-base font-sans-medium text-primary">{label}</Text>
        </Pressable>
    );
}

interface RowProps {
    label: string;
    detail?: string;
    icon?: IconName;
    iconColor?: Color;
    onPress?(): void;
    children?: ReactNode;
}

/** A line in a list. Opens something when onPress is given. */
export function Row({ label, detail, icon, iconColor, onPress, children }: RowProps) {
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            disabled={!onPress}
            onPress={onPress}
            className="min-h-14 flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
        >
            {icon ? <Icon name={icon} color={iconColor} /> : null}
            <View className="flex-1 gap-1">
                <Text className="text-base font-sans-bold text-primary">{label}</Text>
                {detail ? <Text className="text-sm font-sans-medium text-muted-foreground">{detail}</Text> : null}
                {children}
            </View>
            {onPress ? <Icon name="chevron-forward" color="mutedForeground" size={18} /> : null}
        </Pressable>
    );
}

export const statusLook: Record<DisplayStatus, { icon: IconName; color: Color; text: string }> = {
    todo: { icon: "ellipse-outline", color: "mutedForeground", text: "text-muted-foreground" },
    ok: { icon: "checkmark-circle", color: "success", text: "text-success" },
    no_proof: { icon: "chatbubble-ellipses-outline", color: "warning", text: "text-warning" },
    problem: { icon: "warning", color: "destructive", text: "text-destructive" },
    not_applicable: { icon: "remove-circle-outline", color: "mutedForeground", text: "text-muted-foreground" },
};

/** Always a word and an icon, never colour alone. */
export function StatusLabel({ status }: { status: DisplayStatus }) {
    const look = statusLook[status];
    return (
        <View className="flex-row items-center gap-1">
            <Icon name={look.icon} color={look.color} size={16} />
            <Text className={clsx("text-sm font-sans-bold", look.text)}>{t(`status.${status}`)}</Text>
        </View>
    );
}

export function Notice({ children, icon = "information-circle-outline", tone = "foreground" }: { children: ReactNode; icon?: IconName; tone?: Color }) {
    return (
        <View accessibilityLiveRegion="polite" className="flex-row gap-3 rounded-2xl bg-muted p-4">
            <Icon name={icon} color={tone} />
            <Text className="flex-1 text-base leading-6 font-sans-medium text-primary">{children}</Text>
        </View>
    );
}

export const Loading = () => (
    <View className="items-center gap-3 py-10">
        <ActivityIndicator color={colors.primary} />
        <Body muted>{t("common.loading")}</Body>
    </View>
);

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon: IconName }) {
    return (
        <View className="items-center gap-2 py-8">
            <Icon name={icon} size={40} color="mutedForeground" />
            <Text className="text-center text-lg font-sans-bold text-primary">{title}</Text>
            {body ? <Text className="text-center text-base font-sans-medium text-muted-foreground">{body}</Text> : null}
        </View>
    );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?(): void }) {
    return (
        <View className="gap-3">
            <Notice icon="alert-circle-outline" tone="destructive">
                {message ?? `${t("common.errorTitle")}. ${t("common.errorBody")}`}
            </Notice>
            {onRetry ? <Button kind="secondary" label={t("common.tryAgain")} onPress={onRetry} /> : null}
        </View>
    );
}
