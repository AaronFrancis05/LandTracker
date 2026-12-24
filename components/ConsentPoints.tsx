import { View } from "react-native";

import { Body, Icon } from "@/components/ui";
import { consentPoints } from "@/content/consent";

export function ConsentPoints() {
    return (
        <View className="gap-4">
            {consentPoints.en.map((point) => (
                <View key={point} className="flex-row gap-3">
                    <Icon name="ellipse" size={10} color="accentText" />
                    <View className="flex-1">
                        <Body>{point}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
