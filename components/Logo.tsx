import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { LOGO } from "@/constants/logo";
import { logoColors } from "@/constants/theme";
import { t } from "@/i18n";

interface PartProps {
    /** Its width. */
    size: number;
    /** On a photo or on green. */
    dark?: boolean;
}

/** The house over ploughed land. */
export function LogoMark({ size, dark = false }: PartProps) {
    const look = logoColors[dark ? "dark" : "light"];
    return (
        <Svg width={size} height={size * 1.06} viewBox={LOGO.markBox}>
            {LOGO.mark.map(({ part, d }, index) => (look[part] === "transparent" ? null : <Path key={index} d={d} fill={look[part]} />))}
        </Svg>
    );
}

/** The name in the letters of the logo. */
export const LogoWord = ({ size, dark = false }: PartProps) => (
    <Svg width={size} height={size * 0.3056} viewBox={LOGO.wordBox}>
        <Path d={LOGO.word} fill={logoColors[dark ? "dark" : "light"].word} fillRule="evenodd" />
    </Svg>
);

/** The logo beside its name, for the pages to come in and for a shared report. */
export const Logo = ({ small = false }: { small?: boolean }) => (
    <View accessible accessibilityRole="image" accessibilityLabel={t("app.name")} className={small ? "flex-row items-center gap-2" : "flex-row items-center justify-center gap-3"}>
        <LogoMark size={small ? 38 : 62} />
        <LogoWord size={small ? 70 : 106} />
    </View>
);

/** The green land that comes up from the bottom of the opening. */
export const OpeningLand = ({ width }: { width: number }) => (
    <Svg width={width} height={(width * 236) / 360} viewBox="0 0 360 236">
        <Path d={LOGO.land} fill={logoColors.land} />
        <Path d={LOGO.landEdge} fill="none" stroke={logoColors.landEdge} strokeWidth={1.5} />
        <G fill="none" stroke={logoColors.landLine} strokeWidth={1} opacity={0.75}>
            <Path d={LOGO.landLines} />
        </G>
    </Svg>
);
