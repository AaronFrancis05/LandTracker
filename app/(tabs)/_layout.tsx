import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui";
import { tabs } from "@/constants/tabs";
import { colors, components } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

export default function TabLayout() {
    const insets = useSafeAreaInsets();
    const { features } = useApp();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.mutedForeground,
                tabBarAllowFontScaling: false,
                tabBarLabelStyle: { fontFamily: "sans-semibold", fontSize: 13, marginTop: 2 },
                tabBarStyle: {
                    height: components.tabBar.height + insets.bottom,
                    paddingTop: components.tabBar.itemPaddingVertical,
                    paddingBottom: insets.bottom + components.tabBar.itemPaddingVertical,
                    backgroundColor: colors.background,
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
                            <Icon name={focused ? tab.activeIcon : tab.icon} color={focused ? "primary" : "mutedForeground"} size={components.tabBar.iconSize} />
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
}
