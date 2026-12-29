import { Text, View } from "react-native";

import type { IconName } from "@/components/ui";
import type { Interest } from "@/lib/checks";
import type { Purpose } from "@/lib/market/types";

export const interestIcons: Record<Interest, IconName> = { title: "certificate", kibanja: "house-line", lease: "key", customary: "users-three", unsure: "question" };
export const purposeIcons: Record<Purpose, IconName> = { home: "house-line", farm: "plant", business: "storefront", industry: "factory" };

/** Two or three words that stand out on a photo. Never says that land was approved or checked. */
export const Pill = ({ children }: { children: string }) => (
    <View className="self-start rounded-full bg-beacon px-4 py-1.5">
        <Text className="text-sm font-sans-semibold text-foreground">{children}</Text>
    </View>
);
