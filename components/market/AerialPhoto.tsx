import { View } from "react-native";
import { FadeIn } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Enter } from "@/components/motion";
import { colors, motion } from "@/constants/theme";
import { t } from "@/i18n";
import { frame, outlinePath, toPoints, type Aerial, type Point } from "@/lib/market/outline";

interface OutlineProps {
    points: Point[];
    width: number;
    height: number;
    small?: boolean;
    /** Off while the corners are being marked: the next corner has to be seen. */
    dim?: boolean;
}

/** The land stays bright and the ground around it goes darker, so the plot is seen first. */
export function Outline({ points, width, height, small = false, dim = true }: OutlineProps) {
    const land = outlinePath(points, width, height);
    return (
        <Svg width={width} height={height}>
            {dim ? <Path d={`M0 0H${width}V${height}H0Z${land}`} fill={colors.shade} fillOpacity={0.45} fillRule="evenodd" /> : null}
            <Path d={land} fill="none" stroke={colors.onDark} strokeWidth={small ? 2 : 3} strokeDasharray={small ? "5 4" : "13 8"} strokeLinejoin="round" />
        </Svg>
    );
}

interface Props {
    aerial: Aerial;
    width: number;
    height: number;
    small?: boolean;
    /** Off for the reviewer, who compares the land around it too. */
    dim?: boolean;
}

/** The seller's photo from above with the land outlined. The page always says that the line is the seller's own (listing.drawn). */
export function AerialPhoto({ aerial, width, height, small = false, dim = true }: Props) {
    const photo = frame(aerial, { width, height });
    return (
        <View className="overflow-hidden bg-soft" style={{ width, height }}>
            <View className="absolute" style={{ left: photo.left, top: photo.top }}>
                <StoredPhoto path={aerial.path} label={t("listing.aerial")} width={photo.width} height={photo.height} />
                <Enter style={{ position: "absolute" }} pointerEvents="none" entering={small ? undefined : FadeIn.delay(motion.normal).duration(motion.slow)}>
                    <Outline points={toPoints(aerial.outline)} width={photo.width} height={photo.height} small={small} dim={dim} />
                </Enter>
            </View>
        </View>
    );
}
