import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { CONTOURS } from "@/constants/contours";
import { markColors } from "@/constants/theme";

/** The green of the opening with height lines on it, like a land map. Fills the space it is given, or fits around what is in it. */
export const Contours = ({ children, whole = false }: { children?: ReactNode; /** For a whole screen: the lines are turned to stand up. */ whole?: boolean }) => (
    <View className={whole ? "flex-1 overflow-hidden" : "overflow-hidden"} style={{ backgroundColor: markColors.deep }}>
        <View className="absolute inset-0" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Svg width="100%" height="100%" viewBox={whole ? "14 10 212 330" : "10 14 330 212"} preserveAspectRatio="xMidYMid slice">
                <G transform={whole ? "translate(240 0) rotate(90)" : undefined}>
                    <Path d={CONTOURS} fill="none" stroke={markColors.line} strokeWidth={whole ? 0.6 : 0.9} />
                </G>
            </Svg>
        </View>
        {children}
    </View>
);
