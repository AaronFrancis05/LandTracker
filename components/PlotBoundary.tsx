import { View } from "react-native";
import Svg, { Circle, Path, Polygon } from "react-native-svg";

import { colors } from "@/constants/theme";
import type { DisplayStatus } from "@/lib/checks";
import { boundaryStretches, CORNERS } from "@/lib/plotShape";

interface Props {
    statuses: DisplayStatus[];
    size: number;
    /** On the green panel the lines are light. */
    onGreen?: boolean;
    children?: React.ReactNode;
}

const line: Record<DisplayStatus, keyof typeof colors> = {
    ok: "success",
    not_applicable: "success",
    no_proof: "warning",
    warning: "warning",
    problem: "destructive",
    todo: "control",
};

const ORDER: DisplayStatus[] = ["ok", "not_applicable", "no_proof", "warning", "problem", "todo"];

/**
 * One stretch of boundary for each check. The plot is closed only when every check is done.
 * It repeats what the words beside it say, so screen readers skip it.
 */
export function PlotBoundary({ statuses, size, onGreen = false, children }: Props) {
    // Done first, so the closed part of the boundary grows as the checks are done.
    const ordered = [...statuses].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const small = size < 80;
    const width = small ? 6 : 3;
    const paths = boundaryStretches(Math.max(ordered.length, 1), small ? 0 : 3);
    return (
        <View style={{ width: size, height: size }} className="items-center justify-center" accessible={false} importantForAccessibility="no-hide-descendants">
            <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
                {small || onGreen ? null : <Polygon points={CORNERS.map((corner) => corner.join(",")).join(" ")} fill={colors.background} />}
                {paths.map((d, index) => {
                    const status = ordered[index] ?? "todo";
                    const todo = status === "todo";
                    return (
                        <Path
                            key={d}
                            d={d}
                            fill="none"
                            stroke={colors[onGreen ? (status === "problem" ? "beacon" : "onPrimary") : line[status]]}
                            strokeWidth={todo ? width * 0.6 : status === "problem" ? width * 1.5 : width}
                            strokeDasharray={todo ? (small ? "5 5" : "2.5 3") : undefined}
                            strokeOpacity={onGreen && todo ? 0.65 : 1}
                            strokeLinejoin="round"
                        />
                    );
                })}
                {small
                    ? null
                    : CORNERS.map(([x, y]) => (
                          <Circle
                              key={`${x}-${y}`}
                              cx={x}
                              cy={y}
                              r={2.8}
                              fill={onGreen ? colors.beacon : colors.background}
                              stroke={onGreen ? colors.beacon : colors.foreground}
                              strokeWidth={1.2}
                          />
                      ))}
            </Svg>
            {children}
        </View>
    );
}
