import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { CONTOURS } from "@/constants/contours";
import { colors, markColors } from "@/constants/theme";

/** The dark ground with height lines on it, like a land map. Fills the space it is given, or fits around what is in it. */
export const Contours = ({ children, tall = false, fill = false, green = false }: { children?: ReactNode; /** For a whole screen: the lines are turned to stand up. */ tall?: boolean; fill?: boolean; /** The green of the app, for the opening and sign-in. */ green?: boolean }) => (
    <View className={fill ? "flex-1 overflow-hidden" : "overflow-hidden"} style={{ backgroundColor: green ? markColors.deep : colors.dark }}>
        <View className="absolute inset-0" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Svg width="100%" height="100%" viewBox={tall ? "14 10 212 330" : "10 14 330 212"} preserveAspectRatio="xMidYMid slice">
                <G transform={tall ? "translate(240 0) rotate(90)" : undefined}>
                    <Path d={CONTOURS} fill="none" stroke={green ? markColors.line : colors.darkLine} strokeWidth={tall ? 0.6 : 0.9} />
                </G>
            </Svg>
        </View>
        {children}
    </View>
);
