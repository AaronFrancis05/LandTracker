import { View } from "react-native";

import { Body, Icon, Notice, type IconName } from "@/components/ui";
import { consent } from "@/content/consent";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

const icons: IconName[] = [
    "business-outline", "folder-outline", "create-outline", "shield-outline", "lock-closed-outline", "storefront-outline",
    "server-outline", "time-outline", "download-outline", "people-outline", "person-outline",
];

export function ConsentPoints() {
    if (!isVisible(consent)) return <Notice icon="time-outline">{t("consent.hidden")}</Notice>;
    return (
        <View className="gap-4">
            {localized(consent).points.map((point, index) => (
                <View key={point} className="flex-row gap-3">
                    <Icon name={icons[index] ?? "ellipse-outline"} color="primary" />
                    <View className="flex-1">
                        <Body>{point}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
