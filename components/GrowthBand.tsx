import { View } from "react-native";

import { Body } from "@/components/ui";
import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import type { Band } from "@/lib/growth";

const FILLED: Record<Band, number> = { high: 3, medium: 2, low: 1, unknown: 0 };

/** One, two or three steps, so it can be read without seeing the colour. */
export function GrowthSteps({ band }: { band: Band }) {
    return (
        <View className="h-6 w-8 flex-row items-end gap-1" importantForAccessibility="no-hide-descendants" aria-hidden>
            {[10, 16, 24].map((height, step) => {
                const filled = step < FILLED[band];
                return <View key={height} className="flex-1" style={{ height, borderRadius: 2, borderWidth: 1.5, borderColor: filled ? colors.primary : colors.control, backgroundColor: filled ? colors.primary : colors.background }} />;
            })}
        </View>
    );
}

export function GrowthBand({ band }: { band: Band }) {
    return (
        <View className="flex-row items-center gap-3">
            <GrowthSteps band={band} />
            <Body strong>{t(`growth.${band}`)}</Body>
        </View>
    );
}
