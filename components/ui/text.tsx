import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { Text, useWindowDimensions, View } from "react-native";

import { fontSizes } from "@/constants/theme";

/**
 * Text that is large already. It grows with the phone's text size, but only up to `most` times.
 * The size is worked out here, because with maxFontSizeMultiplier Android still stretches the space between the lines.
 */
export function LargeText({ size, most, style, ...rest }: ComponentProps<typeof Text> & { size: keyof typeof fontSizes; most: number }) {
    const grown = Math.min(useWindowDimensions().fontScale, most);
    const [fontSize, lineHeight] = fontSizes[size];
    return <Text {...rest} allowFontScaling={false} style={[{ fontSize: fontSize * grown, lineHeight: lineHeight * grown }, style]} />;
}

/** The large name or question at the top of a page, with one soft line under it. */
export const Title = ({ children, lead, size = "3xl", center = false }: { children: string; lead?: string; size?: "2xl" | "3xl" | "4xl"; center?: boolean }) => (
    <View className={clsx(size === "4xl" ? "gap-3" : "gap-1.5", center && "items-center")}>
        <LargeText size={size} most={1.35} accessibilityRole="header" aria-level={1} className={clsx("font-bold text-foreground", center && "text-center")}>
            {children}
        </LargeText>
        {lead ? <Text className={clsx("font-normal text-muted-foreground", size === "4xl" ? "text-lg" : "text-base", center && "text-center")}>{lead}</Text> : null}
    </View>
);

export const Heading = ({ children }: { children: ReactNode }) => (
    <Text accessibilityRole="header" aria-level={2} className="text-lg font-bold text-foreground">
        {children}
    </Text>
);

export const Body = ({ children, muted = false, strong = false }: { children: ReactNode; muted?: boolean; strong?: boolean }) => (
    <Text className={clsx("text-base", strong ? "font-semibold" : "font-normal", muted ? "text-muted-foreground" : "text-foreground")}>{children}</Text>
);

export const Small = ({ children, center = false }: { children: ReactNode; center?: boolean }) => (
    <Text className={clsx("text-sm font-normal text-muted-foreground", center && "text-center")}>{children}</Text>
);

/** An address that stays on one line. When it is too long the middle goes, because its start and its end say whose it is. */
export const Email = ({ children, center = false }: { children: string; center?: boolean }) => (
    <Text numberOfLines={1} ellipsizeMode="middle" className={clsx("text-sm font-normal text-muted-foreground", center && "text-center")}>
        {children}
    </Text>
);
