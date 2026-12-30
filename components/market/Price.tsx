import { View } from "react-native";

import { LargeText } from "@/components/ui";
import { formatUgx, formatUgxShort } from "@/lib/format";

/** The price as the first thing to see. It is never rounded. */
export function Price({ amount, large = false }: { amount: number; large?: boolean }) {
    return (
        <View accessible accessibilityLabel={formatUgx(amount)}>
            <LargeText size={large ? "2xl" : "lg"} most={1.3} adjustsFontSizeToFit numberOfLines={1} className="font-semibold text-foreground">
                {formatUgxShort(amount)}
            </LargeText>
        </View>
    );
}
