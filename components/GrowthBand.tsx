import { Text, View } from "react-native";

import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import type { Band } from "@/lib/growth";

export const bandColors = { high: "growthHigh", medium: "growthMedium", low: "growthLow", unknown: "control" } as const satisfies Record<Band, keyof typeof colors>;

/** The colour of the area on the map. The word is always beside it. An empty square means that there is not enough data. */
export const GrowthSquare = ({ band }: { band: Band }) => (
    <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        className="size-5 rounded-md border"
        style={{ borderColor: band === "unknown" ? colors.control : colors.growthHigh, backgroundColor: band === "unknown" ? "transparent" : colors[bandColors[band]] }}
    />
);

export const GrowthBand = ({ band }: { band: Band }) => (
    <View className="flex-row items-center gap-2.5">
        <GrowthSquare band={band} />
        <Text className="text-md font-medium text-foreground">{t(`growth.${band}`)}</Text>
    </View>
);
