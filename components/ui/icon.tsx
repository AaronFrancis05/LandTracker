import { clsx } from "clsx";
import { createContext, use } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import { iconPaths } from "@/components/ui/icons";
import { colors, shadows } from "@/constants/theme";

export type IconName = keyof typeof iconPaths;
export type Color = keyof typeof colors;

/** One set of icons, Lucide, as plain lines. An icon never stands in a square of its own. */
export const Icon = ({ name, color = "foreground", size = 24, line = 2, filled = false }: { name: IconName; color?: Color; size?: number; line?: number; /** A heart that is saved. */ filled?: boolean }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={styles.icon} aria-hidden importantForAccessibility="no-hide-descendants">
        <Path d={iconPaths[name]} fill={filled ? colors[color] : "none"} stroke={colors[color]} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
);

/** How something stands: done, look here, stop, or not done yet. */
export type Sign = "done" | "attention" | "stop" | "todo";

const CIRCLE = "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0";
const OCTAGON = "M8.7 2h6.6a2 2 0 0 1 1.4.6l4.7 4.7a2 2 0 0 1 .6 1.4v6.6a2 2 0 0 1-.6 1.4l-4.7 4.7a2 2 0 0 1-1.4.6H8.7a2 2 0 0 1-1.4-.6l-4.7-4.7a2 2 0 0 1-.6-1.4V8.7a2 2 0 0 1 .6-1.4l4.7-4.7A2 2 0 0 1 8.7 2Z";
const signs: Record<Exclude<Sign, "todo">, { shape: string; mark: string; color: Color }> = {
    done: { shape: CIRCLE, mark: "m16.5 9-5.5 5.5L8 12", color: "badge" },
    attention: { shape: CIRCLE, mark: "M12 7.5V12M12 16h.01", color: "mutedForeground" },
    stop: { shape: OCTAGON, mark: "M12 7.5V13M12 16.5h.01", color: "destructive" },
};

/** The small sign before a status. The word is always beside it, so nobody needs the colour. */
export function SignIcon({ sign, size = 18, color }: { sign: Sign; size?: number; color?: Color }) {
    if (sign === "todo") return <Icon name="circle" color={color ?? "control"} size={size - 1} line={2.2} />;
    const { shape, mark, color: own } = signs[sign];
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" style={styles.icon} aria-hidden importantForAccessibility="no-hide-descendants">
            <Path d={shape} fill={colors[color ?? own]} />
            <Path d={mark} fill="none" stroke={colors.paper} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
    );
}

/** True for the buttons that lie on the photo at the top of a page. They are white then. */
export const OnPhoto = createContext(false);

interface IconButtonProps {
    icon: IconName;
    /** Said by screen readers, because there is no word to see. Only for actions everyone knows. */
    label: string;
    onPress(): void;
    /** Green and round, for the send button. */
    main?: boolean;
    color?: Color;
    size?: number;
    /** On or off, for a heart. */
    selected?: boolean;
    disabled?: boolean;
    busy?: boolean;
}

export function IconButton({ icon, label, onPress, main = false, color, size = 24, selected, disabled = false, busy = false }: IconButtonProps) {
    const onPhoto = use(OnPhoto);
    const inactive = disabled || busy;
    const ink = color ?? (main ? "onPrimary" : selected !== undefined ? "primary" : "foreground");
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: inactive, busy, selected }}
            aria-pressed={selected}
            disabled={inactive}
            hitSlop={2}
            onPress={onPress}
            className={clsx("items-center justify-center rounded-full", main ? "h-[50px] w-[50px] bg-primary active:bg-primary-pressed" : "h-11 w-11 active:bg-soft", onPhoto && "bg-paper", inactive && "opacity-50")}
            style={onPhoto ? shadows.float : undefined}
        >
            {busy ? <ActivityIndicator color={colors[ink]} /> : <Icon name={icon} color={ink} size={size} filled={selected} />}
        </Pressable>
    );
}

const styles = StyleSheet.create({ icon: { flexShrink: 0 } });
