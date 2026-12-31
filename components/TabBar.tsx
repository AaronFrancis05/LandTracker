import { clsx } from "clsx";
import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tabs } from "expo-router";

import { Icon, type IconName } from "@/components/ui";
import { iconPaths } from "@/components/ui/icons";
import { tabs } from "@/constants/tabs";
import { colors, components, shadows } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const { height, iconSize, name: [fontSize, lineHeight] } = components.tabBar;

/** What is light again on the filled icon of the open page: the folds of the map, the back of the book, the hole of the wheel. */
const INNER: Partial<Record<IconName, { line?: string; hole?: string }>> = {
    map: { line: "M15 5.8v15M9 3.2v15" },
    "book-open": { line: "M12 7v14" },
    settings: { hole: "M8.8 12a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0" },
};

/** The icon of the open page is filled. A magnifying glass cannot be filled, so its lines are thicker. */
function OpenIcon({ name }: { name: IconName }) {
    if (name === "search") return <Icon name={name} color="primary" size={iconSize} line={2.8} />;
    const { line, hole } = INNER[name] ?? {};
    return (
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" aria-hidden>
            <Path d={iconPaths[name]} fill={colors.primary} stroke={colors.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            {line ? <Path d={line} stroke={colors.background} strokeWidth={1.6} /> : null}
            {hole ? <Path d={hole} fill={colors.background} /> : null}
        </Svg>
    );
}

/** The five main pages, each with its name, on a bar along the bottom. It changes at once: people press it all day. */
export function TabBar({ state, emitter, navigateToTab }: Pick<BarProps, "state" | "emitter" | "navigateToTab">) {
    const { bottom } = useSafeAreaInsets();
    const { features } = useApp();
    return (
        <View className="absolute inset-x-0 bottom-0 border-t border-border bg-background" style={[{ paddingBottom: bottom }, shadows.bar]}>
            <View accessibilityRole="tablist" className="w-full max-w-page flex-row self-center px-1" style={{ height }}>
                {tabs
                    .filter((tab) => !tab.feature || features[tab.feature])
                    .map((tab) => {
                        const route = state.routes.find((one) => one.name === tab.name);
                        if (!route) return null;
                        const open = state.routes[state.index]?.key === route.key;
                        const press = () => {
                            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                            if (!open && !event.defaultPrevented) navigateToTab(route.key);
                        };
                        return (
                            <Pressable
                                key={tab.name}
                                accessibilityRole="tab"
                                accessibilityLabel={t(tab.title)}
                                accessibilityState={{ selected: open }}
                                aria-selected={open}
                                onPress={press}
                                className="flex-1 items-center justify-center gap-1 active:opacity-60"
                            >
                                {open ? <OpenIcon name={tab.icon} /> : <Icon name={tab.icon} size={iconSize} line={1.9} />}
                                {/* The bar has no room for larger letters. Screen readers say every name. */}
                                <Text allowFontScaling={false} numberOfLines={1} style={{ fontSize, lineHeight }} className={clsx(open ? "font-bold text-primary" : "font-medium text-foreground")}>
                                    {t(tab.title)}
                                </Text>
                            </Pressable>
                        );
                    })}
            </View>
        </View>
    );
}
