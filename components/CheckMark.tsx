import { clsx } from "clsx";
import { useState } from "react";
import { Text, View } from "react-native";

import { Press } from "@/components/motion";
import { Body, Icon, Small, type Color, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { checkName } from "@/lib/landFile";

/** Each status has its own sign, so nobody has to tell the colours apart. */
const marks: Record<DisplayStatus, { sign?: IconName; box: string; color: Color }> = {
    ok: { sign: "check-bold", box: "bg-mark-ok", color: "onPrimary" },
    no_proof: { sign: "dots-three-bold", box: "bg-mark-careful", color: "onPrimary" },
    warning: { sign: "exclamation-mark-bold", box: "bg-mark-careful", color: "onPrimary" },
    problem: { sign: "x-bold", box: "bg-mark-problem", color: "onPrimary" },
    not_applicable: { sign: "minus-bold", box: "bg-control", color: "onPrimary" },
    todo: { box: "border-2 border-control bg-paper", color: "control" },
};

/** The small round sign for a status. Say the status in words near it. */
export function StatusMark({ status, large = false }: { status: DisplayStatus; large?: boolean }) {
    const { sign, box, color } = marks[status];
    return <View className={clsx("items-center justify-center rounded-full", large ? "h-8 w-8" : "h-6 w-6", box)}>{sign ? <Icon name={sign} color={color} size={large ? 18 : 14} /> : null}</View>;
}

/** How one check stands, over its name on its own page. */
export const Standing = ({ status }: { status: DisplayStatus }) => (
    <View className="flex-row items-center gap-3 pb-2">
        <StatusMark status={status} />
        <Text className={clsx("flex-1 text-base font-sans-semibold", status === "problem" ? "text-destructive" : "text-muted-foreground")}>{t(`status.${status}`)}</Text>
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
    status: DisplayStatus;
    name: string;
    items: CheckItem[];
    startsOpen: boolean;
    onOpen?(id: string): void;
}

function CheckGroup({ status, name, items, startsOpen, onOpen }: GroupProps) {
    const [open, setOpen] = useState(startsOpen);
    return (
        <View className="border-t border-border">
            <Press
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${items.length}`}
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                onPress={() => setOpen(!open)}
                className={clsx("flex-row items-center gap-4 pt-4 active:opacity-70", open ? "min-h-14 pb-1" : "min-h-16 pb-4")}
            >
                <StatusMark status={status} />
                <Text className={clsx("flex-1 text-lg font-sans-bold", status === "problem" ? "text-destructive" : "text-foreground")}>{name}</Text>
                <Text className="text-base font-sans-semibold text-muted-foreground">{items.length}</Text>
                <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
                    <Icon name="caret-down" color="mutedForeground" size={20} />
                </View>
            </Press>
            {open ? (
                <View className="pb-3 pl-10">
                    {items.map(({ id, detail }) => (
                        <Press
                            key={id}
                            accessibilityRole={onOpen ? "button" : undefined}
                            accessibilityLabel={[checkName(id), name, detail].filter(Boolean).join(". ")}
                            disabled={!onOpen}
                            onPress={() => onOpen?.(id)}
                            className="min-h-12 flex-row items-center gap-3 py-3 active:opacity-70"
                        >
                            <View className="flex-1">
                                <Body>{checkName(id)}</Body>
                                {detail ? <Small>{detail}</Small> : null}
                            </View>
                            {onOpen ? <Icon name="caret-right" color="control" size={18} /> : null}
                        </Press>
                    ))}
                </View>
            ) : null}
        </View>
    );
}

/** Every check under how it stands, so a status is said once and not on each line. What needs work comes first. */
export function CheckGroups({ checks, says = ownWords, onOpen }: { checks: CheckItem[]; says?: Says; onOpen?(id: string): void }) {
    const groups = EVERY.map((status) => ({ status, items: checks.filter((check) => check.status === status) })).filter((group) => group.items.length > 0);
    return (
        <View className="border-b border-border">
            {groups.map(({ status, items }, index) => (
                <CheckGroup key={status} status={status} name={t(says(status).name)} items={items} startsOpen={index === 0 || !SETTLED.includes(status)} onOpen={onOpen} />
            ))}
        </View>
    );
}
