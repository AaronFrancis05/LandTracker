import { Tabs } from "expo-router";
import { View } from "react-native";
import Animated, { ZoomIn, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui";
import { tabs } from "@/constants/tabs";
import { colors, components, motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

export default function TabLayout() {
    const insets = useSafeAreaInsets();
    const { features } = useApp();
    const still = useReducedMotion();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                sceneStyle: { backgroundColor: colors.background },
                animation: still ? "none" : "shift",
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.mutedForeground,
                tabBarAllowFontScaling: false,
                tabBarLabelStyle: { fontFamily: "sans-semibold", fontSize: 13, letterSpacing: -0.2, marginTop: 4, marginHorizontal: -spacing[1] },
                tabBarIconStyle: { width: spacing[14], height: spacing[8] },
                tabBarStyle: {
                    height: components.tabBar.height + insets.bottom,
                    paddingTop: components.tabBar.itemPaddingVertical,
                    paddingBottom: insets.bottom + components.tabBar.itemPaddingVertical,
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                },
            }}
        >
            {tabs.map((tab) => (
                <Tabs.Screen
                    key={tab.name}
                    name={tab.name}
                    options={{
                        title: t(tab.title),
                        href: tab.feature && !features[tab.feature] ? null : undefined,
                        tabBarIcon: ({ focused }) => (
                            <View className="h-8 w-14 items-center justify-center">
                                {focused ? <Animated.View entering={ZoomIn.duration(motion.normal)} style={{ position: "absolute", inset: 0, borderRadius: spacing[4], backgroundColor: colors.soft }} /> : null}
                                <View>
                                    <Icon name={focused ? tab.activeIcon : tab.icon} color={focused ? "primary" : "mutedForeground"} size={components.tabBar.iconSize} />
                                </View>
                            </View>
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
}
