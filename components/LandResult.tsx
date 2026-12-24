import { clsx } from "clsx";
import { Text, View } from "react-native";

import { Icon, type IconName } from "@/components/ui";
import type { colors } from "@/constants/theme";
import { t } from "@/i18n";
import { resultText, type FileSummary } from "@/lib/landFile";

const look: Record<FileSummary["result"]["kind"], { icon: IconName; color: keyof typeof colors; border: string; text: string }> = {
    stop: { icon: "hand-left", color: "destructive", border: "border-destructive", text: "text-destructive" },
    not_ready: { icon: "hourglass-outline", color: "warning", border: "border-warning", text: "text-warning" },
    complete: { icon: "checkmark-done", color: "success", border: "border-success", text: "text-success" },
};

const Count = ({ label, value }: { label: string; value: number }) => (
    <View className="flex-row justify-between">
        <Text className="text-base font-sans-medium text-primary">{label}</Text>
        <Text className="text-base font-sans-bold text-primary">{value}</Text>
    </View>
);

/** The plain result at the top of a land file. */
export function LandResult({ summary, children }: { summary: FileSummary; children?: React.ReactNode }) {
    const style = look[summary.result.kind];
    const text = resultText(summary.result);
    return (
        <View className={clsx("gap-3 rounded-2xl border-2 bg-card p-5", style.border)}>
            <View className="flex-row items-center gap-3">
                <Icon name={style.icon} color={style.color} size={30} />
                <Text accessibilityRole="header" className={clsx("flex-1 text-2xl font-sans-extrabold", style.text)}>
                    {text.title}
                </Text>
            </View>
            {children}
            <Text className="text-base leading-6 font-sans-semibold text-primary">{text.body}</Text>
            <View className="gap-1">
                <Count label={t("result.countOk")} value={summary.counts.ok} />
                <Count label={t("result.countProblem")} value={summary.counts.problem} />
                <Count label={t("result.countTodo")} value={summary.counts.todo} />
            </View>
        </View>
    );
}
