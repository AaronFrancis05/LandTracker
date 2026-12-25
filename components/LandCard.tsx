import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { Contours } from "@/components/Contours";
import { Icon, type IconName } from "@/components/ui";
import type { Interest } from "@/lib/checks";
import type { Purpose } from "@/lib/market/types";

export const interestIcons: Record<Interest, IconName> = { title: "certificate", kibanja: "house-line", lease: "key", customary: "users-three", unsure: "question" };
export const purposeIcons: Record<Purpose, IconName> = { home: "house-line", farm: "plant", business: "storefront", industry: "factory" };

interface Props {
    icon: IconName;
    /** A few quiet words over the name. */
    over?: string;
    name: string;
    /** 1 when it is the title of the screen. */
    level?: 1 | 2;
    /** What goes on the dark ground. */
    children: ReactNode;
    /** Joined on under the dark ground. */
    foot?: ReactNode;
}

/** One piece of land: its name on white, joined to the dark ground. Used once on a screen. */
export const LandCard = ({ icon, over, name, level = 1, children, foot }: Props) => (
    <View className="overflow-hidden rounded-panel">
        <View className="z-10 flex-row items-center gap-4 rounded-panel bg-surface p-5">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-primary">
                <Icon name={icon} color="onPrimary" size={26} />
            </View>
            <View className="flex-1 gap-1">
                {over ? <Text className="text-sm font-sans text-muted-foreground">{over}</Text> : null}
                <Text accessibilityRole="header" aria-level={level} className="text-xl font-sans-bold text-foreground">
                    {name}
                </Text>
            </View>
        </View>
        {/* Runs on behind the round corners above and below it. */}
        <View className={foot ? "-my-5" : "-mt-5"}>
            <Contours>
                <View className={foot ? "px-5 py-10" : "px-5 pb-5 pt-10"}>{children}</View>
            </Contours>
        </View>
        {foot}
    </View>
);

/** Two or three words that stand out on a photo or on the dark ground. Never says that land was approved or checked. */
export const Pill = ({ children }: { children: string }) => (
    <View className="self-start rounded-full bg-beacon px-3 py-1">
        <Text className="text-sm font-sans-semibold text-foreground">{children}</Text>
    </View>
);
