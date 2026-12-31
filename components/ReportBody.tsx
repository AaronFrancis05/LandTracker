import { CheckProgress, ResultNotice, wordsOf } from "@/components/LandResult";
import { Logo } from "@/components/Logo";
import { Body, Facts, Group, Hint, Row, Section, SignIcon, Small, statusSigns, Title } from "@/components/ui";
import { t } from "@/i18n";
import type { ReportView } from "@/lib/report/build";

const sentence = (line: string) => (/[.!?]$/.test(line) ? line : `${line}.`);

/** A land check report, the same for the person who made it and for whoever it is shared with. */
export function ReportBody({ view }: { view: ReportView }) {
    const words = wordsOf(view.resultLook, view.sections.flatMap((section) => section.items.map((item) => ({ name: item.name, status: section.status }))));
    return (
        <>
            <Logo small />
            <Title size="2xl" lead={view.madeOn}>
                {view.title}
            </Title>
            <ResultNotice words={words} />
            <CheckProgress words={words} />
            <Hint icon="user-round">{view.who}</Hint>
            <Facts items={view.facts} />
            {view.sections.map((section) => (
                <Section key={section.status} title={section.title}>
                    <Group>
                        {section.items.map((item) => (
                            <Row key={item.name} label={item.name} detail={item.lines.length > 0 ? item.lines.map(sentence).join(" ") : undefined} leading={<SignIcon sign={statusSigns[section.status]} size={21} />} />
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
            <Small>{view.notice}</Small>
        </>
    );
}
