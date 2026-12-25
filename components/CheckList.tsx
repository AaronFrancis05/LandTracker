import { Text } from "react-native";

import { Group, Row, Section, statusLook } from "@/components/ui";
import { localized, t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { isVisible } from "@/lib/content";
import { checkName, type CheckLine } from "@/lib/landFile";

const GROUPS: { title: "group.problem" | "group.todo" | "group.done"; statuses: DisplayStatus[] }[] = [
    { title: "group.problem", statuses: ["problem"] },
    { title: "group.todo", statuses: ["todo"] },
    { title: "group.done", statuses: ["ok", "no_proof", "not_applicable"] },
];

export function CheckList({ lines, onOpen }: { lines: CheckLine[]; onOpen?(checkId: string): void }) {
    return GROUPS.map(({ title, statuses }) => {
        const group = lines.filter((line) => statuses.includes(line.status));
        if (group.length === 0) return null;
        return (
            <Section key={title} title={`${t(title)} (${group.length})`}>
                <Group>
                    {group.map(({ check, status }) => (
                        <Row
                            key={check.id}
                            label={checkName(check.id)}
                            icon={statusLook[status].icon}
                            iconColor={statusLook[status].color}
                            detail={status === "problem" && isVisible(check) ? localized(check).ifProblem : undefined}
                            onPress={onOpen && (() => onOpen(check.id))}
                        >
                            {title === "group.done" ? <Text className={`text-sm font-sans-semibold ${statusLook[status].text}`}>{t(`status.${status}`)}</Text> : null}
                        </Row>
                    ))}
                </Group>
            </Section>
        );
    });
}
