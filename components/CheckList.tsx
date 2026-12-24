import { View } from "react-native";

import { Heading, Row, StatusLabel } from "@/components/ui";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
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
            <View key={title} className="gap-2">
                <Heading>{`${t(title)} (${group.length})`}</Heading>
                {group.map(({ check, status }) => (
                    <Row key={check.id} label={checkName(check.id)} onPress={onOpen && (() => onOpen(check.id))}>
                        <StatusLabel status={status} />
                    </Row>
                ))}
            </View>
        );
    });
}
