import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Turn } from "@/components/motion";
import { Group, Icon, Row, StatusLabel } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { checkName } from "@/lib/landFile";

/** How one check stands, over its name on its own page. */
export const Standing = ({ status }: { status: DisplayStatus }) => (
    <View className="pb-1">
        <StatusLabel status={status} />
    </View>
);

const EVERY: DisplayStatus[] = ["problem", "warning", "todo", "no_proof", "ok", "not_applicable"];
/** Nothing is left to do here, so these start closed. */
const SETTLED: DisplayStatus[] = ["ok", "not_applicable"];

type Says = (status: DisplayStatus) => { name: TextKey };
const ownWords: Says = (status) => ({ name: `status.${status}` });

export interface CheckItem {
    id: string;
    status: DisplayStatus;
    /** Who checked it, and when. */
    detail?: string;
}

interface GroupProps {
    name: string;
    items: CheckItem[];
    startsOpen: boolean;
    onOpen?(id: string): void;
}

function CheckGroup({ name, items, startsOpen, onOpen }: GroupProps) {
    const [open, setOpen] = useState(startsOpen);
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${items.length}`}
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                onPress={() => setOpen(!open)}
                className="min-h-12 flex-row items-center gap-2 active:opacity-60"
            >
                <Text className="shrink text-base font-medium text-foreground">{name}</Text>
                <Text className="flex-1 text-base font-normal text-muted-foreground">{items.length}</Text>
                <Turn on={open}>
                    <Icon name="caret-down" color="mutedForeground" size={20} />
                </Turn>
            </Pressable>
            {open ? (
                <Group>
                    {items.map(({ id, detail }) => (
                        <Row
                            key={id}
                            label={checkName(id)}
                            detail={detail}
                            accessibilityLabel={[checkName(id), name, detail].filter(Boolean).join(". ")}
                            onPress={onOpen && (() => onOpen(id))}
                        />
                    ))}
                </Group>
            ) : null}
        </View>
    );
}

/** Every check under how it stands, so a status is said once and not on each line. What needs work comes first. */
export function CheckGroups({ checks, says = ownWords, onOpen }: { checks: CheckItem[]; says?: Says; onOpen?(id: string): void }) {
    const groups = EVERY.map((status) => ({ status, items: checks.filter((check) => check.status === status) })).filter((group) => group.items.length > 0);
    return (
        <View className="gap-3">
            {groups.map(({ status, items }, index) => (
                <CheckGroup key={status} name={t(says(status).name)} items={items} startsOpen={index === 0 || !SETTLED.includes(status)} onOpen={onOpen} />
            ))}
        </View>
    );
}
