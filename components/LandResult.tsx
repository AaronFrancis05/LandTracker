import { clsx } from "clsx";
import { Text, View } from "react-native";

import { PlotBoundary } from "@/components/PlotBoundary";
import { Icon, statusLook, type Color, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { resultText, type FileSummary, type ResultLook } from "@/lib/landFile";

/** Red and amber appear only for a problem or a warning. A file that is not finished is calm. */
export const resultLook: Record<ResultLook, { icon: IconName; color: Color; panel: string; text: string }> = {
    stop: { icon: "hand-palm-fill", color: "destructive", panel: "bg-destructive-soft", text: "text-destructive" },
    not_ready: { icon: "circle-dashed", color: "mutedForeground", panel: "bg-surface", text: "text-foreground" },
    careful: { icon: "warning-circle-fill", color: "warning", panel: "bg-warning-soft", text: "text-warning" },
    complete: { icon: "check-circle-fill", color: "success", panel: "bg-success-soft", text: "text-success" },
};

/** The result in one short line, for a list. */
export function ResultLabel({ look, title }: { look: ResultLook; title: string }) {
    const style = resultLook[look];
    return (
        <View className="flex-row items-center gap-2">
            <Icon name={style.icon} color={style.color} size={20} />
            <Text className={clsx("flex-1 text-sm font-sans-semibold", style.text)}>{title}</Text>
        </View>
    );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The plain result at the top of a land file: how far along it is, and what that means. */
export function LandResult({ summary }: { summary: FileSummary }) {
    const { counts, lines } = summary;
    const text = resultText(summary.result);
    const style = resultLook[text.look];
    const parts: { status: DisplayStatus; label: TextKey; value: number }[] = [
        { status: "problem", label: "result.countProblem", value: counts.problem },
        { status: "warning", label: "result.countWarning", value: counts.warning },
        { status: "no_proof", label: "result.countNoProof", value: counts.noProof },
        { status: "ok", label: "result.countOk", value: counts.ok },
        { status: "todo", label: "result.countTodo", value: counts.todo },
    ];
    return (
        <View className={clsx("items-center gap-5 rounded-panel px-4 py-6", style.panel)}>
            <PlotBoundary statuses={lines.map((line) => line.status)} size={192}>
                <Text className="text-2xl font-sans-bold text-foreground">{t("result.progress", { done: lines.length - counts.todo - counts.problem, total: lines.length })}</Text>
                <Text className="text-sm font-sans text-muted-foreground">{t("result.progressDone")}</Text>
            </PlotBoundary>
            <View className="gap-2">
                <View className="flex-row items-center justify-center gap-2">
                    <Icon name={style.icon} color={style.color} />
                    <Text accessibilityRole="header" aria-level={2} className={clsx("shrink text-lg font-sans-bold", style.text)}>
                        {text.title}
                    </Text>
                </View>
                <Text className="text-center text-base font-sans text-foreground">{text.body}</Text>
            </View>
            <View className="flex-row flex-wrap justify-center gap-x-5 gap-y-2">
                {parts
                    .filter((part) => part.value > 0)
                    .map((part) => (
                        <View key={part.status} className="flex-row items-center gap-2">
                            <Icon name={statusLook[part.status].icon} color={statusLook[part.status].color} size={20} />
                            <Text className="text-sm font-sans text-foreground">{`${part.value} ${lowerFirst(t(part.label))}`}</Text>
                        </View>
                    ))}
            </View>
        </View>
    );
}
