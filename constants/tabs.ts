import type { IconName } from "@/components/ui";
import type { TextKey } from "@/i18n";

export const tabs: { name: string; title: TextKey; icon: IconName; activeIcon: IconName; feature?: "marketplace_enabled" }[] = [
    { name: "find", title: "tab.find", icon: "magnifying-glass", activeIcon: "magnifying-glass-bold", feature: "marketplace_enabled" },
    { name: "index", title: "tab.land", icon: "map-trifold", activeIcon: "map-trifold-fill" },
    { name: "messages", title: "tab.messages", icon: "chat-circle", activeIcon: "chat-circle-fill", feature: "marketplace_enabled" },
    { name: "learn", title: "tab.learn", icon: "book-open", activeIcon: "book-open-fill" },
    { name: "settings", title: "tab.settings", icon: "gear-six", activeIcon: "gear-six-fill" },
];
