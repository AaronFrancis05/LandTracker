import { clsx } from "clsx";
import { Text, View } from "react-native";

import { LandCard } from "@/components/LandCard";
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

const onDark: Partial<Record<DisplayStatus, Color>> = { ok: "onDarkSuccess", no_proof: "beacon", warning: "beacon", problem: "onDarkProblem", todo: "onDarkMuted" };

interface Props {
    /** One for each check. */
    statuses: DisplayStatus[];
    look: ResultLook;
    title: string;
    body: string[];
    icon: IconName;
    over?: string;
    name: string;
    level?: 1 | 2;
}

/** The result of a land file, ready for LandResult. */
export function resultOf(summary: FileSummary): Pick<Props, "statuses" | "look" | "title" | "body"> {
    const { look, title, body } = resultText(summary.result);
    return { statuses: summary.lines.map((line) => line.status), look, title, body: [body] };
}

/** The top of a land file and of its report: which land, how far along the checks are, and what that means. */
export function LandResult({ statuses, look, title, body, ...land }: Props) {
    const style = resultLook[look];
    const count = (...wanted: DisplayStatus[]) => statuses.filter((status) => wanted.includes(status)).length;
    const parts: { status: DisplayStatus; label: TextKey; value: number }[] = [
        { status: "problem", label: "result.countProblem", value: count("problem") },
        { status: "warning", label: "result.countWarning", value: count("warning") },
        { status: "no_proof", label: "result.countNoProof", value: count("no_proof") },
        { status: "ok", label: "result.countOk", value: count("ok", "not_applicable") },
        { status: "todo", label: "result.countTodo", value: count("todo") },
    ];
    return (
        <LandCard
            {...land}
            foot={
                <View className={clsx("gap-2 rounded-panel p-5", style.panel)}>
                    <View className="flex-row items-center gap-3">
                        <Icon name={style.icon} color={style.color} />
                        <Text accessibilityRole="header" aria-level={2} className={clsx("flex-1 text-lg font-sans-bold", style.text)}>
                            {title}
                        </Text>
                    </View>
                    {body.map((line) => (
                        <Text key={line} className="text-base font-sans text-foreground">
                            {line}
                        </Text>
                    ))}
                </View>
            }
        >
            <View className="flex-row flex-wrap items-center justify-center gap-6">
                <PlotBoundary walk statuses={statuses} size={148}>
                    <Text className="text-xl font-sans-bold text-on-dark">{t("result.progress", { done: statuses.length - count("todo", "problem"), total: statuses.length })}</Text>
                    <Text className="text-sm font-sans text-on-dark-muted">{t("result.progressDone")}</Text>
                </PlotBoundary>
                <View className="min-w-30 flex-1 gap-3">
                    {parts
                        .filter((part) => part.value > 0)
                        .map((part) => (
                            <View key={part.status} className="flex-row items-center gap-2">
                                <Icon name={statusLook[part.status].icon} color={onDark[part.status]} size={20} />
                                <Text className="flex-1 text-sm font-sans-semibold text-on-dark">{`${part.value} ${lowerFirst(t(part.label))}`}</Text>
                            </View>
                        ))}
                </View>
            </View>
        </LandCard>
    );
}
