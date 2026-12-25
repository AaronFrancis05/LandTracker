import type { IconName } from "@/components/ui";
import type { TextKey } from "@/i18n";

export const tabs: { name: string; title: TextKey; icon: IconName; activeIcon: IconName }[] = [
    { name: "index", title: "tab.land", icon: "map-outline", activeIcon: "map" },
    { name: "learn", title: "tab.learn", icon: "book-outline", activeIcon: "book" },
    { name: "settings", title: "tab.settings", icon: "settings-outline", activeIcon: "settings" },
];
