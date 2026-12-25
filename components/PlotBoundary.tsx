import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { colors } from "@/constants/theme";
import type { DisplayStatus } from "@/lib/checks";
import { boundaryStretches, CORNERS } from "@/lib/plotShape";
import { useWalk } from "@/lib/useWalk";

interface Props {
    statuses: DisplayStatus[];
    size: number;
    /** Walks the finished part when it is first shown, and any new part later. */
    walk?: boolean;
    children?: React.ReactNode;
}

const line: Record<DisplayStatus, keyof typeof colors> = {
    ok: "onDark",
    not_applicable: "onDark",
    no_proof: "beacon",
    warning: "beacon",
    problem: "onDarkProblem",
    todo: "onDarkMuted",
};

const ORDER: DisplayStatus[] = ["ok", "not_applicable", "no_proof", "warning", "problem", "todo"];

/**
 * One stretch of boundary for each check, drawn on the dark ground or on a photo. The plot is closed only when every check is done.
 * It repeats what the words beside it say, so screen readers skip it.
 */
export function PlotBoundary({ statuses, size, walk = false, children }: Props) {
    // Done first, so the closed part of the boundary grows as the checks are done.
    const ordered = [...statuses].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const shown = useWalk(ordered.filter((status) => status !== "todo").length, walk);
    const small = size < 80;
    const width = small ? 6 : 3;
    const paths = boundaryStretches(Math.max(ordered.length, 1), small ? 0 : 3);
    return (
        <View style={{ width: size, height: size }} className="items-center justify-center" accessible={false} importantForAccessibility="no-hide-descendants">
            <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
                {paths.map((d, index) => {
                    const status = (index < shown ? ordered[index] : null) ?? "todo";
                    const todo = status === "todo";
                    return (
                        <Path
                            key={d}
                            d={d}
                            fill="none"
                            stroke={colors[line[status]]}
                            strokeWidth={todo ? width * 0.6 : status === "problem" ? width * 1.5 : width}
                            strokeDasharray={todo ? (small ? "5 5" : "2.5 3") : undefined}
                            strokeOpacity={todo ? 0.75 : 1}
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
                              fill={colors.beacon}
                              stroke={colors.dark}
                              strokeWidth={0.8}
                          />
                      ))}
            </Svg>
            {children}
        </View>
    );
}
