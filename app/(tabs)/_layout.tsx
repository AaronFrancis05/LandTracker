import { Tabs } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";

import { TabBar } from "@/components/TabBar";
import { tabs } from "@/constants/tabs";
import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

export default function TabLayout() {
    const { features } = useApp();
    const still = useReducedMotion();
    return (
        <Tabs
            tabBar={({ state, emitter, navigateToTab }) => <TabBar state={state} emitter={emitter} navigateToTab={navigateToTab} />}
            screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: still ? "none" : "shift" }}
        >
            {tabs.map((tab) => (
                <Tabs.Screen key={tab.name} name={tab.name} options={{ title: t(tab.title), href: tab.feature && !features[tab.feature] ? null : undefined }} />
            ))}
        </Tabs>
    );
}
