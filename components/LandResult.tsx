import { clsx } from "clsx";
import { Text, useWindowDimensions, View } from "react-native";

import { CheckBar } from "@/components/CheckBar";
import { Body, Title } from "@/components/ui";
import { LARGE_TEXT } from "@/constants/theme";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { resultText, type FileSummary, type ResultLook } from "@/lib/landFile";

/** How the result is written: a few words and no sign beside them. Only a problem is red, and nothing is green, so it never looks like a promise. */
export const resultLook: Record<ResultLook, { text: string; short: TextKey }> = {
    stop: { text: "text-destructive", short: "result.shortStop" },
    not_ready: { text: "text-foreground", short: "result.shortNotReady" },
    careful: { text: "text-foreground", short: "result.shortCareful" },
    complete: { text: "text-foreground", short: "result.complete" },
};

const isDone = (status: DisplayStatus) => status !== "todo" && status !== "problem";

/** "6 of 15", for the end of a line. */
export const countText = (statuses: DisplayStatus[]) => t("result.progress", { done: statuses.filter(isDone).length, total: statuses.length });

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

/** How many checks are done, in words with a line under them. */
export function CheckCount({ statuses, dark = false }: { statuses: DisplayStatus[]; dark?: boolean }) {
    return (
        <View className="gap-2">
            <Text className={clsx("text-base font-medium", dark ? "text-on-dark" : "text-foreground")}>{`${countText(statuses)} ${t("result.progressDone")}`}</Text>
            <CheckBar dark={dark} part={statuses.filter(isDone).length / Math.max(1, statuses.length)} />
        </View>
    );
}

/** The top of a land file and of its report: which land, what the checks mean, and how far along they are. */
export function LandResult({ statuses, look, title, body, over, name }: Props) {
    const { fontScale } = useWindowDimensions();
    const place = over ? <Body muted>{over}</Body> : null;
    // With large text the result goes above the place, so that "Do not pay" is always in the first view.
    const large = fontScale > LARGE_TEXT;
    return (
        <View className="gap-5">
            <View className="gap-1">
                <Title>{name}</Title>
                {large ? null : place}
            </View>
            <View className="gap-1">
                <Text className={clsx("text-lg font-semibold", resultLook[look].text)}>{title}</Text>
                {body.map((text) => (
                    <Body key={text}>{text}</Body>
                ))}
            </View>
            {large ? place : null}
            <CheckCount statuses={statuses} />
        </View>
    );
}
