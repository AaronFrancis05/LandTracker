import { clsx } from "clsx";
import { Children, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, useWindowDimensions, View } from "react-native";

import { Press } from "@/components/motion";
import { Icon, type Color, type IconName } from "@/components/ui/icon";
import { LARGE_TEXT, colors, shadows } from "@/constants/theme";

interface ButtonProps {
    label: string;
    onPress(): void;
    /** primary: green, only one on a page. secondary: soft green. plain: white with a thin line. quiet: only green words. */
    kind?: "primary" | "secondary" | "plain" | "quiet";
    icon?: IconName;
    /** An arrow behind the words, when it leads to another page. */
    after?: IconName;
    /** Lower, for a button inside a box. */
    small?: boolean;
    /** Red words, for what cannot be undone. */
    danger?: boolean;
    disabled?: boolean;
    busy?: boolean;
}

const looks: Record<NonNullable<ButtonProps["kind"]>, { box: string; text: string; ink: Color }> = {
    primary: { box: "bg-primary active:bg-primary-pressed", text: "text-on-primary", ink: "onPrimary" },
    secondary: { box: "bg-sage active:opacity-80", text: "text-foreground", ink: "foreground" },
    plain: { box: "border border-button-line bg-paper active:bg-soft", text: "text-foreground", ink: "foreground" },
    quiet: { box: "active:bg-soft", text: "text-primary", ink: "primary" },
};

export function Button({ label, onPress, kind = "primary", icon, after, small = false, danger = false, disabled = false, busy = false }: ButtonProps) {
    const inactive = disabled || busy;
    const { box, text, ink } = looks[kind];
    const color: Color = danger ? "destructive" : ink;
    return (
        <Press
            accessibilityRole="button"
            accessibilityState={{ disabled: inactive, busy }}
            disabled={inactive}
            onPress={onPress}
            className={clsx("flex-row items-center justify-center gap-2.5 rounded-control px-4 py-2.5", small || kind === "quiet" ? "min-h-12" : "min-h-14.5", box, inactive && "opacity-50")}
            style={kind === "plain" ? shadows.button : undefined}
        >
            {busy ? <ActivityIndicator color={colors[color]} /> : icon ? <Icon name={icon} color={color} size={21} /> : null}
            <Text className={clsx("shrink text-center text-base font-semibold", danger ? "text-destructive" : text)}>{label}</Text>
            {after ? <Icon name={after} color={color} size={19} /> : null}
        </Press>
    );
}

/** Two buttons side by side. With large text they stand under each other. */
export function Pair({ children }: { children: ReactNode }) {
    const under = useWindowDimensions().fontScale > LARGE_TEXT;
    return (
        <View className={under ? "gap-3" : "flex-row gap-3"}>
            {Children.toArray(children).map((child, index) => (
                <View key={index} className={under ? undefined : "flex-1"}>
                    {child}
                </View>
            ))}
        </View>
    );
}

/** A few green words to press, such as "Forgot password?". */
export const TextLink = ({ label, onPress, disabled = false }: { label: string; onPress(): void; disabled?: boolean }) => (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} hitSlop={4} onPress={onPress} className={clsx("min-h-11 justify-center active:opacity-60", disabled && "opacity-50")}>
        <Text className="text-md font-semibold text-primary">{label}</Text>
    </Pressable>
);
