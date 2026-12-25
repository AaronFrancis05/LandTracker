import { View } from "react-native";

import { Body, Icon, Notice, type IconName } from "@/components/ui";
import { consent } from "@/content/consent";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

const icons: IconName[] = [
    "buildings", "folder-simple", "pencil-simple", "prohibit", "lock-simple", "storefront", "hard-drives", "clock", "download-simple", "users", "user",
];

export function ConsentPoints() {
    if (!isVisible(consent)) return <Notice icon="clock">{t("consent.hidden")}</Notice>;
    return (
        <View className="gap-6">
            {localized(consent).points.map((point, index) => (
                <View key={point} className="flex-row gap-4">
                    <Icon name={icons[index] ?? "circle"} />
                    <View className="flex-1">
                        <Body>{point}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
