import { clsx } from "clsx";
import { Text, View } from "react-native";

import { resultLook } from "@/components/LandResult";
import { Body, Fact, Group, Icon, Row, Section, Small, statusLook } from "@/components/ui";
import { t } from "@/i18n";
import type { ReportView } from "@/lib/report/build";

export function ReportBody({ view }: { view: ReportView }) {
    const look = resultLook[view.resultLook];
    return (
        <View className="gap-6">
            <Small>{view.madeOn}</Small>
            <View className={clsx("gap-3 rounded-panel p-5", look.panel)}>
                <View className="flex-row items-center gap-3">
                    <Icon name={look.icon} color={look.color} />
                    <Text accessibilityRole="header" aria-level={2} className={clsx("flex-1 text-xl font-sans-bold", look.text)}>
                        {view.resultTitle}
                    </Text>
                </View>
                {[...new Set([view.resultBody, view.notice])].map((line) => (
                    <Body key={line}>{line}</Body>
                ))}
            </View>
            <Body muted>{view.who}</Body>
            <Group>
                {view.facts.map((fact) => (
                    <Fact key={fact.label} label={fact.label}>
                        {fact.value}
                    </Fact>
                ))}
            </Group>
            {view.sections.map((section) => (
                <Section key={section.status} title={`${section.title} (${section.items.length})`}>
                    <Group>
                        {section.items.map((item) => (
                            <Row key={item.name} icon={statusLook[section.status].icon} iconColor={statusLook[section.status].color} label={item.name}>
                                {item.lines.length > 0 ? <Body muted>{item.lines.map((line) => (/[.!?]$/.test(line) ? line : `${line}.`)).join(" ")}</Body> : null}
                            </Row>
                        ))}
                    </Group>
                </Section>
            ))}
            {view.people.length > 0 ? (
                <Section title={t("report.people")}>
                    {view.people.map((person, index) => (
                        <Body key={index}>{person}</Body>
                    ))}
                </Section>
            ) : null}
        </View>
    );
}
