import { clsx } from "clsx";
import { Text, View } from "react-native";

import { formatUgx, formatUgxShort } from "@/lib/format";

/** The price as the first thing to see: a small "UGX" over a large number. It is never rounded. */
export function Price({ amount, large = false }: { amount: number; large?: boolean }) {
    const [unit, ...number] = formatUgxShort(amount).split(" ");
    const text = number.join(" ");
    return (
        <View accessible accessibilityLabel={formatUgx(amount)}>
            {large ? <Text className="text-base font-sans-semibold text-muted-foreground">{unit}</Text> : null}
            <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.2} className={clsx("font-display text-foreground", !large ? "text-2xl" : text.length < 6 ? "text-5xl" : "text-4xl")}>
                {large ? text : `${unit} ${text}`}
            </Text>
        </View>
    );
}
