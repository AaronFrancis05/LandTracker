import { View } from "react-native";
import Svg, { Circle, Polygon, Text as SvgText } from "react-native-svg";

import { usePageWidth } from "@/components/market/ListingRow";
import { Facts, Small } from "@/components/ui";
import { colors, fonts } from "@/constants/theme";
import { t } from "@/i18n";
import { formatDate, formatNumber } from "@/lib/format";
import type { SurveyFacts } from "@/lib/market/types";

const HEIGHT = 210;
/** Four sides are drawn as a plot usually looks. It is still not to scale. */
const FOUR = [[0.14, 0.2], [0.8, 0.12], [0.88, 0.84], [0.2, 0.88]] as const;

function cornersOf(count: number, width: number) {
    const points = count === 4 ? FOUR : Array.from({ length: count }, (_, index) => {
        const turn = (index / count) * 2 * Math.PI - Math.PI / 2;
        return [0.5 + 0.38 * Math.cos(turn), 0.5 + 0.4 * Math.sin(turn)] as const;
    });
    return points.map(([x, y]) => ({ x: x * width, y: y * HEIGHT }));
}

/** Only the lengths are known, not the angles. So the drawing says that it is not to scale. */
function Sides({ sides, size }: { sides: number[]; size: number }) {
    const width = usePageWidth();
    const corners = cornersOf(sides.length, width);
    const middle = { x: width / 2, y: HEIGHT / 2 };
    return (
        <View className="gap-1.5">
            <View className="overflow-hidden rounded-photo bg-soft" accessible accessibilityLabel={sides.map((side) => t("survey.metres", { metres: formatNumber(side) })).join(", ")}>
                <Svg width={width} height={HEIGHT}>
                    <Polygon points={corners.map(({ x, y }) => `${x},${y}`).join(" ")} fill={colors.sage} stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" />
                    {corners.map(({ x, y }, index) => (
                        <Circle key={index} cx={x} cy={y} r={6} fill={colors.paper} stroke={colors.primary} strokeWidth={2.5} />
                    ))}
                    {sides.map((side, index) => {
                        const from = corners[index];
                        const to = corners[(index + 1) % corners.length];
                        if (!from || !to) return null;
                        // Inside the edge, so it never leaves the picture.
                        const x = (from.x + to.x) / 2;
                        const y = (from.y + to.y) / 2;
                        return (
                            <SvgText key={index} x={x + (middle.x - x) * 0.24} y={y + (middle.y - y) * 0.24 + 5} fontSize={14} fontFamily={fonts.semibold} fill={colors.foreground} textAnchor="middle">
                                {t("survey.metres", { metres: formatNumber(side) })}
                            </SvgText>
                        );
                    })}
                    <SvgText x={middle.x} y={middle.y + 7} fontSize={20} fontFamily={fonts.semibold} fill={colors.primary} textAnchor="middle">
                        {t("listing.size", { size: formatNumber(size) })}
                    </SvgText>
                </Svg>
            </View>
            <Small>{t("survey.notToScale")}</Small>
        </View>
    );
}

export const SurveyPlan = ({ survey }: { survey: SurveyFacts }) => (
    <View className="gap-3">
        {survey.sides.length >= 3 && survey.sides.length <= 12 ? <Sides sides={survey.sides} size={survey.size_m2} /> : null}
        <Facts
            items={[
                { label: t("listing.sizeLabel"), value: t("listing.size", { size: formatNumber(survey.size_m2) }) },
                { label: t("survey.corners"), value: String(survey.corners) },
                { label: t("survey.measuredBy"), value: `${survey.surveyor_name}, ${formatDate(survey.measured_on)}` },
                { label: t("survey.neighbours"), value: t("survey.signed", { there: survey.neighbours_there, total: survey.neighbours_total }) },
            ]}
        />
        <Small>{t("survey.notOwner")}</Small>
    </View>
);
