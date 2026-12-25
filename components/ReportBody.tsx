import { clsx } from "clsx";
import { Text, View } from "react-native";

import { Body, Card, Group, Section, Small, StatusLabel } from "@/components/ui";
import { t } from "@/i18n";
import type { ReportView } from "@/lib/report/build";

const tone = {
    stop: ["bg-destructive", "text-on-primary", "text-on-primary"],
    not_ready: ["bg-warning-soft", "text-warning", "text-foreground"],
    careful: ["bg-warning-soft", "text-warning", "text-foreground"],
    complete: ["bg-success-soft", "text-success", "text-foreground"],
} as const;

export function ReportBody({ view }: { view: ReportView }) {
    const [band, titleColor, textColor] = tone[view.resultLook];
    return (
        <View className="gap-5">
            <Small>{view.madeOn}</Small>
            <View className={clsx("gap-2 rounded-panel p-4", band)}>
                <Text accessibilityRole="header" aria-level={2} className={clsx("text-xl font-sans-bold", titleColor)}>
                    {view.resultTitle}
                </Text>
                {[...new Set([view.resultBody, view.notice])].map((line) => (
                    <Text key={line} className={clsx("text-base font-sans", textColor)}>
                        {line}
                    </Text>
                ))}
            </View>
            <Body>{view.who}</Body>
            <Group>
                {view.facts.map((fact) => (
                    <View key={fact.label} className="px-4 py-3">
                        <Small>{fact.label}</Small>
                        <Body strong>{fact.value}</Body>
                    </View>
                ))}
            </Group>
            {view.sections.map((section) => (
                <Section key={section.status} title={`${section.title} (${section.items.length})`}>
                    <Group>
                        {section.items.map((item) => (
                            <View key={item.name} className="gap-1 px-4 py-3">
                                <Body strong>{item.name}</Body>
                                <StatusLabel status={section.status} />
                                {item.lines.map((line, index) => (
                                    <Body key={index}>{line}</Body>
                                ))}
                            </View>
                        ))}
                    </Group>
                </Section>
            ))}
            {view.people.length > 0 ? (
                <Section title={t("report.people")}>
                    <Card>
                        {view.people.map((person, index) => (
                            <Body key={index}>{person}</Body>
                        ))}
                    </Card>
                </Section>
            ) : null}
        </View>
    );
}
