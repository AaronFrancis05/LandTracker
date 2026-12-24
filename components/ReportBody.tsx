import { clsx } from "clsx";
import { Text, View } from "react-native";

import { Body, Card, Heading, Notice, StatusLabel } from "@/components/ui";
import { t } from "@/i18n";
import type { ReportView } from "@/lib/report/build";

const tone = {
    stop: ["border-destructive", "text-destructive"],
    not_ready: ["border-warning", "text-warning"],
    complete: ["border-success", "text-success"],
} as const;

export function ReportBody({ view }: { view: ReportView }) {
    const [border, color] = tone[view.resultKind];
    return (
        <View className="gap-5">
            <Body muted>{view.madeOn}</Body>
            <View className={clsx("gap-2 rounded-2xl border-2 bg-card p-5", border)}>
                <Text accessibilityRole="header" className={clsx("text-2xl font-sans-extrabold", color)}>
                    {view.resultTitle}
                </Text>
                {[...new Set([view.resultBody, view.notice])].map((line) => (
                    <Body key={line}>{line}</Body>
                ))}
            </View>
            <Notice>{view.who}</Notice>
            <Card>
                {view.facts.map((fact) => (
                    <View key={fact.label}>
                        <Text className="text-sm font-sans-medium text-muted-foreground">{fact.label}</Text>
                        <Text className="text-base font-sans-bold text-primary">{fact.value}</Text>
                    </View>
                ))}
            </Card>
            {view.sections.map((section) => (
                <View key={section.status} className="gap-2">
                    <Heading>{`${section.title} (${section.items.length})`}</Heading>
                    {section.items.map((item) => (
                        <Card key={item.name}>
                            <Text className="text-base font-sans-bold text-primary">{item.name}</Text>
                            <StatusLabel status={section.status} />
                            {item.lines.map((line, index) => (
                                <Body key={index}>{line}</Body>
                            ))}
                        </Card>
                    ))}
                </View>
            ))}
            {view.people.length > 0 ? (
                <Card>
                    <Heading>{t("report.people")}</Heading>
                    {view.people.map((person, index) => (
                        <Body key={index}>{person}</Body>
                    ))}
                </Card>
            ) : null}
        </View>
    );
}
