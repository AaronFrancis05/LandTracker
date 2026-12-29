import { clsx } from "clsx";
import { Text, useWindowDimensions, View } from "react-native";

import { PlotBoundary } from "@/components/PlotBoundary";
import { Body, Title } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { resultText, type FileSummary, type ResultLook } from "@/lib/landFile";
import { useWalk } from "@/lib/useWalk";

/** How the result is written: a few words and no sign beside them. A finished file is not green, so it never looks like a promise. */
export const resultLook: Record<ResultLook, { text: string; short: TextKey }> = {
    stop: { text: "text-destructive", short: "result.shortStop" },
    not_ready: { text: "text-destructive", short: "result.shortNotReady" },
    careful: { text: "text-warning", short: "result.shortCareful" },
    complete: { text: "text-foreground", short: "result.complete" },
};

const isDone = (status: DisplayStatus) => status !== "todo" && status !== "problem";

interface Props {
    /** One for each check. */
    statuses: DisplayStatus[];
    look: ResultLook;
    title: string;
    body: string[];
    over?: string;
    name: string;
}

/** The result of a land file, ready for LandResult. */
export function resultOf(summary: FileSummary): Pick<Props, "statuses" | "look" | "title" | "body"> {
    const { look, title, body } = resultText(summary.result);
    return { statuses: summary.lines.map((line) => line.status), look, title, body: [body] };
}

/** How many checks are done, inside the plot. The line is drawn while the number goes up. */
export function PlotCount({ statuses, size, ground = "light", walk = true }: { statuses: DisplayStatus[]; size: number; ground?: "light" | "dark"; walk?: boolean }) {
    const done = statuses.filter(isDone).length;
    const shown = useWalk(statuses.filter((status) => status !== "todo").length, walk);
    const dark = ground === "dark";
    const large = size >= 220;
    return (
        <View accessible accessibilityLabel={`${t("result.progress", { done, total: statuses.length })} ${t("result.progressDone")}`}>
            <PlotBoundary statuses={statuses} size={size} shown={shown} ground={ground}>
                {/* The number is a picture here: it is already large, and would grow out of the plot. */}
                <Text allowFontScaling={false} className={clsx("font-display", large ? "text-5xl" : "text-3xl", dark ? "text-on-dark" : "text-foreground")}>
                    {Math.min(shown, done)}
                </Text>
                <Text allowFontScaling={false} className={clsx("font-sans-semibold", large ? "-mt-2 text-lg" : "text-sm", dark ? "text-on-dark" : "text-muted-foreground")}>
                    {t("result.of", { total: statuses.length })}
                </Text>
            </PlotBoundary>
        </View>
    );
}

/** The top of a land file and of its report: which land, how far along the checks are, and what that means. */
export function LandResult({ statuses, look, title, body, over, name }: Props) {
    const { width, fontScale } = useWindowDimensions();
    const place = over ? <Body muted>{over}</Body> : null;
    const result = (
        <View className="gap-1">
            <Text className={clsx("text-xl font-display", resultLook[look].text)}>{title}</Text>
            {body.map((text) => (
                <Body key={text}>{text}</Body>
            ))}
        </View>
    );
    // Above the plot, and with large text also above the place, so that "Do not pay" is always in the first view.
    const large = fontScale > 1.25;
    return (
        <View className="gap-5">
            <View className="gap-1">
                <Title>{name}</Title>
                {large ? null : place}
            </View>
            {result}
            {large ? place : null}
            <View className="items-center">
                <PlotCount statuses={statuses} size={Math.min(width - 48, 320)} />
            </View>
        </View>
    );
}
