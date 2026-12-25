import type { IconName } from "@/components/ui";
import type { TextKey } from "@/i18n";

export const tabs: { name: string; title: TextKey; icon: IconName; activeIcon: IconName; feature?: "marketplace_enabled" }[] = [
    { name: "find", title: "tab.find", icon: "search-outline", activeIcon: "search", feature: "marketplace_enabled" },
    { name: "index", title: "tab.land", icon: "map-outline", activeIcon: "map" },
    { name: "messages", title: "tab.messages", icon: "chatbubbles-outline", activeIcon: "chatbubbles", feature: "marketplace_enabled" },
    { name: "learn", title: "tab.learn", icon: "book-outline", activeIcon: "book" },
    { name: "settings", title: "tab.settings", icon: "settings-outline", activeIcon: "settings" },
];
