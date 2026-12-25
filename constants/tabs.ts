import type { ImageSourcePropType } from "react-native";

import { icons } from "./icons";

interface AppTab {
    name: string;
    title: string;
    icon: ImageSourcePropType;
}

export const tabs: AppTab[] = [
    { name: "index", title: "Home", icon: icons.home },
    { name: "search", title: "Search", icon: icons.search },
    { name: "profile", title: "Settings", icon: icons.setting },
];
