import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { LINES } from "@/constants/lines";
import { logoColors } from "@/constants/theme";

const looks = {
    /** The top right corner, behind the logo. */
    corner: { width: 230, height: 250, x: "60%", y: "40%", place: { right: -30, top: -30 } },
    /** Behind the words of a page that has nothing to show. */
    page: { width: 360, height: 460, x: "50%", y: "50%", place: { alignSelf: "center", top: 70 } },
} as const;

/** Soft height lines, as on a land map. They fade out at the edges. Only decoration, so screen readers skip them. */
export function PageLines({ look }: { look: keyof typeof looks }) {
    const { width, height, x, y, place } = looks[look];
    const id = useId().replace(/\W/g, "");
    return (
        <View pointerEvents="none" style={[styles.box, place]} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            <Svg width={width} height={height} viewBox={LINES[look].box}>
                <Defs>
                    <RadialGradient id={`${id}g`} cx={x} cy={y} rx="60%" ry="60%" fx={x} fy={y}>
                        <Stop offset="0.35" stopColor="#fff" stopOpacity={1} />
                        <Stop offset="1" stopColor="#fff" stopOpacity={0} />
                    </RadialGradient>
                    <Mask id={`${id}m`}>
                        <Rect width={width} height={height} fill={`url(#${id}g)`} />
                    </Mask>
                </Defs>
                <Path d={LINES[look].d} fill="none" stroke={logoColors.pageLine} strokeWidth={1.2} strokeLinejoin="round" mask={`url(#${id}m)`} />
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({ box: { position: "absolute" } });
