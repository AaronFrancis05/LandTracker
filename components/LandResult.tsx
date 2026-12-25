import { clsx } from "clsx";
import { Text, View } from "react-native";

import { PlotBoundary } from "@/components/PlotBoundary";
import { Icon, statusLook, type Color, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { resultText, type FileSummary, type ResultLook } from "@/lib/landFile";

const look: Record<ResultLook, { icon: IconName; color: Color; band: string; text: string }> = {
    stop: { icon: "hand-left", color: "onPrimary", band: "bg-destructive", text: "text-on-primary" },
    not_ready: { icon: "hourglass", color: "warning", band: "bg-warning-soft", text: "text-warning" },
    careful: { icon: "alert-circle", color: "warning", band: "bg-warning-soft", text: "text-warning" },
    complete: { icon: "checkmark-done-circle", color: "success", band: "bg-success-soft", text: "text-success" },
};

/** The plain result at the top of a land file: what it means, then how far along it is. */
export function LandResult({ summary }: { summary: FileSummary }) {
    const { result, counts, lines } = summary;
    const text = resultText(result);
    const style = look[text.look];
    const rows: { status: DisplayStatus; label: TextKey; value: number }[] = [
        { status: "problem", label: "result.countProblem", value: counts.problem },
        { status: "warning", label: "result.countWarning", value: counts.warning },
        { status: "todo", label: "result.countTodo", value: counts.todo },
        { status: "no_proof", label: "result.countNoProof", value: counts.noProof },
        { status: "ok", label: "result.countOk", value: counts.ok },
    ];
    return (
        <View className="overflow-hidden rounded-panel bg-card">
            <View className={clsx("gap-1 px-4 py-4", style.band)}>
                <View className="flex-row items-center gap-3">
                    <Icon name={style.icon} color={style.color} size={28} />
                    <Text accessibilityRole="header" aria-level={2} className={clsx("flex-1 text-xl font-sans-bold", style.text)}>
                        {text.title}
                    </Text>
                </View>
                <Text className={clsx("text-base font-sans", result.kind === "stop" ? "text-on-primary" : "text-foreground")}>{text.body}</Text>
            </View>
            <View className="flex-row items-center gap-4 p-4">
                <PlotBoundary statuses={lines.map((line) => line.status)} size={124}>
                    <Text className="text-lg font-sans-bold text-foreground">
                        {t("result.progress", { done: lines.length - counts.todo - counts.problem, total: lines.length })}
                    </Text>
                    <Text className="text-sm font-sans text-muted-foreground">{t("result.progressDone")}</Text>
                </PlotBoundary>
                <View className="flex-1 gap-2">
                    {rows
                        .filter((row) => row.value > 0)
                        .map((row) => (
                            <View key={row.status} className="flex-row items-start gap-2">
                                <Icon name={statusLook[row.status].icon} color={statusLook[row.status].color} size={20} />
                                <Text className="flex-1 text-sm font-sans text-foreground">{t(row.label)}</Text>
                                <Text className="text-sm font-sans-bold text-foreground">{row.value}</Text>
                            </View>
                        ))}
                </View>
            </View>
        </View>
    );
}
