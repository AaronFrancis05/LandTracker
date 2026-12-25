import { Text } from "react-native";

import { Group, Row, Section, statusLook } from "@/components/ui";
import type { CheckContent } from "@/content/types";
import { localized, t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { isVisible } from "@/lib/content";
import { checkName, type CheckLine } from "@/lib/landFile";

const GROUPS: { title: "group.problem" | "group.warning" | "group.todo" | "group.done"; statuses: DisplayStatus[] }[] = [
    { title: "group.problem", statuses: ["problem"] },
    { title: "group.warning", statuses: ["warning"] },
    { title: "group.todo", statuses: ["todo"] },
    { title: "group.done", statuses: ["ok", "no_proof", "not_applicable"] },
];

function advice(check: CheckContent, status: DisplayStatus) {
    if (!isVisible(check)) return undefined;
    if (status === "problem") return localized(check).ifProblem;
    return status === "warning" ? localized(check).warning?.then : undefined;
}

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
                            detail={advice(check, status)}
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
