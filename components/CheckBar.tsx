import { clsx } from "clsx";
import { StyleSheet, View } from "react-native";

import { Fill } from "@/components/motion";
import { colors } from "@/constants/theme";

/** How far the checks are, as one line. It repeats the words over it, so screen readers skip it. */
export function CheckBar({ part, dark = false }: { /** From 0 to 1. */ part: number; dark?: boolean }) {
    return (
        <View className={clsx("h-1 w-full overflow-hidden rounded-full", dark ? "bg-on-dark/30" : "bg-soft")} accessible={false} importantForAccessibility="no-hide-descendants">
            {/* It is there when the page opens, and only moves when a check is done. */}
            <Fill from={part} to={part} style={[styles.done, { backgroundColor: dark ? colors.onDark : colors.primary }]} />
        </View>
    );
}

const styles = StyleSheet.create({ done: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2 } });
