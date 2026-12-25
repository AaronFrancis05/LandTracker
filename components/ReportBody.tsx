import { View } from "react-native";

import { LandResult } from "@/components/LandResult";
import { Body, Card, Fact, Group, Row, Section, statusLook } from "@/components/ui";
import { t } from "@/i18n";
import type { ReportView } from "@/lib/report/build";

/** The land and the result, in place of the title of the page. */
export const ReportHead = ({ view }: { view: ReportView }) => (
    <LandResult
        icon="file-text"
        over={view.madeOn}
        name={view.title}
        statuses={view.sections.flatMap((section) => section.items.map(() => section.status))}
        look={view.resultLook}
        title={view.resultTitle}
        body={[...new Set([view.resultBody, view.notice])]}
    />
);

export function ReportBody({ view }: { view: ReportView }) {
    return (
        <View className="gap-6">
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
