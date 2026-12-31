import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Enter, EASE_OUT } from "@/components/motion";
import { SlideInUp } from "react-native-reanimated";
import { colors, motion } from "@/constants/theme";

const SIZE = 44;

/** The edge of the map, and the green pin whose point is on the middle. `drop` changes when the pin lands somewhere new. */
export const PinFrame = ({ label, height, drop, children }: { label: string; height: number; drop: number; children: ReactNode }) => (
    <View className="overflow-hidden rounded-panel border border-border bg-soft" style={{ height }} accessibilityLabel={label}>
        {children}
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <Enter key={drop} entering={drop > 0 ? SlideInUp.duration(motion.step).easing(EASE_OUT) : undefined} style={{ marginBottom: SIZE * 0.84 }}>
                <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24">
                    <Path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0Z" fill={colors.primary} />
                    <Circle cx={12} cy={10} r={3} fill={colors.paper} />
                </Svg>
            </Enter>
        </View>
    </View>
);
