import { clsx } from "clsx";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, LinearTransition, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tabs } from "expo-router";

import { Enter } from "@/components/motion";
import { Icon } from "@/components/ui";
import { tabs } from "@/constants/tabs";
import { components, lift, motion } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** The five main pages, on a bar that floats over the page. Only the open one says its name. */
export function TabBar({ state, emitter, navigateToTab }: Pick<BarProps, "state" | "emitter" | "navigateToTab">) {
    const { bottom } = useSafeAreaInsets();
    const { features } = useApp();
    const still = useReducedMotion();
    const slide = still ? undefined : LinearTransition.duration(motion.normal);
    return (
        <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 items-center px-3" style={{ paddingBottom: bottom + components.tabBar.gap }}>
            <View accessibilityRole="tablist" className="max-w-full flex-row items-center rounded-full bg-paper px-2" style={[{ height: components.tabBar.height }, lift]}>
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
                            <Animated.View key={tab.name} layout={slide} className={open ? "shrink" : undefined}>
                                <Pressable
                                    accessibilityRole="tab"
                                    accessibilityLabel={t(tab.title)}
                                    accessibilityState={{ selected: open }}
                                    aria-selected={open}
                                    onPress={press}
                                    className={clsx("h-12 flex-row items-center justify-center gap-2 rounded-full", open ? "bg-primary px-3" : "w-12 active:bg-surface")}
                                >
                                    <Icon name={open ? tab.activeIcon : tab.icon} color={open ? "onPrimary" : "mutedForeground"} size={components.tabBar.iconSize} />
                                    {open ? (
                                        <Enter entering={FadeIn.duration(motion.normal)} style={styles.name}>
                                            {/* The bar has no room for larger letters. Screen readers say every name. */}
                                            <Text allowFontScaling={false} numberOfLines={1} className="text-sm font-sans-semibold text-on-primary">
                                                {t(tab.title)}
                                            </Text>
                                        </Enter>
                                    ) : null}
                                </Pressable>
                            </Animated.View>
                        );
                    })}
            </View>
        </View>
    );
}

/** A long name is cut short before it pushes the other tabs off the bar. */
const styles = StyleSheet.create({ name: { flexShrink: 1 } });
