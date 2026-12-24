import { View } from "react-native";

import { Body, Icon, type IconName } from "@/components/ui";
import { consentPoints } from "@/content/consent";

const icons: IconName[] = ["folder-outline", "shield-outline", "lock-closed-outline", "server-outline", "people-outline", "download-outline"];

export function ConsentPoints() {
    return (
        <View className="gap-4">
            {consentPoints.en.map((point, index) => (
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
