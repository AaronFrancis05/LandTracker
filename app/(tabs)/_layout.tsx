import { clsx } from "clsx";
import { Tabs } from "expo-router";
import { Image, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tabs } from "@/constants/tabs";
import { colors, components } from "@/constants/theme";

const tabBar = components.tabBar;

interface TabIconProps {
    focused: boolean;
    icon: ImageSourcePropType;
}

const TabIcon = ({ focused, icon }: TabIconProps) => (
    <View className="tabs-icon">
        <View className={clsx("tabs-pill", focused && "tabs-active")}>
            <Image
                source={icon}
                resizeMode="contain"
                style={{ width: tabBar.iconSize, height: tabBar.iconSize, tintColor: colors.tabIcon }}
            />
        </View>
    </View>
);

// Open without an account for now. Phase 1 asks for sign-in only when saving.
export default function TabLayout() {
    const insets = useSafeAreaInsets();

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,
                tabBarStyle: {
                    position: "absolute",
                    bottom: Math.max(insets.bottom, tabBar.horizontalInset),
                    height: tabBar.height,
                    marginHorizontal: tabBar.horizontalInset,
                    backgroundColor: colors.primary,
                    borderTopWidth: 0,
                    borderRadius: tabBar.radius,
                    elevation: 0,
                },
                tabBarItemStyle: {
                    paddingVertical: tabBar.height / 2 - tabBar.iconFrame / 1.6,
                },
                tabBarIconStyle: {
                    width: tabBar.iconFrame,
                    height: tabBar.iconFrame,
                    alignItems: "center",
                },
            }}
        >
            {tabs.map((tab) => (
                <Tabs.Screen
                    key={tab.name}
                    name={tab.name}
                    options={{
                        title: tab.title,
                        tabBarIcon: ({ focused }) => <TabIcon focused={focused} icon={tab.icon} />,
                    }}
                />
            ))}
        </Tabs>
    );
}
