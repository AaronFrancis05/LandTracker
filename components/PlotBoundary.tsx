import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { colors } from "@/constants/theme";
import type { DisplayStatus } from "@/lib/checks";
import { boundaryStretches, LAND } from "@/lib/plotShape";

interface Props {
    statuses: DisplayStatus[];
    size: number;
    /** How many of the finished stretches are drawn. All of them without it. */
    shown?: number;
    /** What it lies on: the page or a tile, or something dark such as a photo. */
    ground?: "light" | "dark";
    children?: ReactNode;
}

const line: Record<NonNullable<Props["ground"]>, Record<DisplayStatus, keyof typeof colors>> = {
    light: { ok: "markOk", not_applicable: "markOk", no_proof: "markCareful", warning: "markCareful", problem: "markProblem", todo: "markTodo" },
    dark: { ok: "onDark", not_applicable: "onDark", no_proof: "beacon", warning: "beacon", problem: "onDarkProblem", todo: "onDark" },
};

const ORDER: DisplayStatus[] = ["ok", "not_applicable", "no_proof", "warning", "problem", "todo"];

/**
 * One stretch of boundary for each check. The plot is closed only when every check is done.
 * It repeats what the words beside it say, so screen readers skip it.
 */
export function PlotBoundary({ statuses, size, shown = Infinity, ground = "light", children }: Props) {
    // Done first, so the closed part of the boundary grows as the checks are done.
    const ordered = [...statuses].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const small = size < 120;
    const width = small ? 6.5 : 4.4;
    const dark = ground === "dark";
    // The round ends reach into the space between two stretches.
    const paths = boundaryStretches(Math.max(ordered.length, 1), width * (small ? 1.5 : 1.75));
    return (
        <View style={{ width: size, height: size }} className="items-center justify-center" accessible={false} importantForAccessibility="no-hide-descendants">
            <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
                <Path d={LAND} fill={dark ? colors.onDark : colors.surface} fillOpacity={dark ? 0.12 : 1} />
                {paths.map((d, index) => {
                    const status = (index < shown ? ordered[index] : null) ?? "todo";
                    return <Path key={d} d={d} fill="none" stroke={colors[line[ground][status]]} strokeWidth={width} strokeOpacity={dark && status === "todo" ? 0.35 : 1} strokeLinecap="round" strokeLinejoin="round" />;
                })}
            </Svg>
            {children}
        </View>
    );
}
