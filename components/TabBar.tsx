import { clsx } from "clsx";
import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tabs } from "expo-router";

import { Icon } from "@/components/ui";
import { tabs } from "@/constants/tabs";
import { components } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const [fontSize, lineHeight] = components.tabBar.name;

/** The five main pages, each with its name, on a bar along the bottom. It changes at once: people press it all day. */
export function TabBar({ state, emitter, navigateToTab }: Pick<BarProps, "state" | "emitter" | "navigateToTab">) {
    const { bottom } = useSafeAreaInsets();
    const { features } = useApp();
    return (
        <View className="absolute inset-x-0 bottom-0 border-t border-border bg-background" style={{ paddingBottom: bottom }}>
            <View accessibilityRole="tablist" className="w-full max-w-[640px] flex-row self-center px-1" style={{ height: components.tabBar.height }}>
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
                                <Icon name={open ? tab.activeIcon : tab.icon} color={open ? "primary" : "mutedForeground"} size={components.tabBar.iconSize} />
                                {/* The bar has no room for larger letters. Screen readers say every name. */}
                                <Text allowFontScaling={false} numberOfLines={1} style={{ fontSize, lineHeight }} className={clsx("font-medium", open ? "text-primary" : "text-muted-foreground")}>
                                    {t(tab.title)}
                                </Text>
                            </Pressable>
                        );
                    })}
            </View>
        </View>
    );
}
