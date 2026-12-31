import type { IconName } from "@/components/ui";
import type { TextKey } from "@/i18n";

export const tabs: { name: string; title: TextKey; icon: IconName; feature?: "marketplace_enabled" }[] = [
    { name: "find", title: "tab.find", icon: "search", feature: "marketplace_enabled" },
    { name: "index", title: "tab.land", icon: "map" },
    { name: "messages", title: "tab.messages", icon: "message", feature: "marketplace_enabled" },
    { name: "learn", title: "tab.learn", icon: "book-open" },
    { name: "settings", title: "tab.settings", icon: "settings" },
];
