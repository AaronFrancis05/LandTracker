import { clsx } from "clsx";
import { Children, useState, type ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { FadeIn } from "react-native-reanimated";

import { Enter, Press, Turn } from "@/components/motion";
import { Icon, type IconName, type Sign } from "@/components/ui/icon";
import { StatusLine } from "@/components/ui/state";
import { Body, Heading, Small } from "@/components/ui/text";
import { LARGE_TEXT, motion, shadows } from "@/constants/theme";

/** Words with an arrow at the right of a heading, such as "All 16". */
const More = ({ label, onPress }: { label: string; onPress(): void }) => (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} className="min-h-8 flex-row items-center gap-0.5 active:opacity-60">
        <Text className="text-sm font-medium text-foreground">{label}</Text>
        <Icon name="chevron-right" size={17} line={2.2} />
    </Pressable>
);

/** A heading that sits close to what it names. */
export const Section = ({ title, help, more, children }: { title?: string; help?: string; more?: { label: string; onPress(): void }; children: ReactNode }) => (
    <View className="gap-3">
        {title ? (
            <View className="gap-1">
                <View className="flex-row items-center justify-between gap-3">
                    <View className="shrink">
                        <Heading>{title}</Heading>
                    </View>
                    {more ? <More {...more} /> : null}
                </View>
                {help ? <Small>{help}</Small> : null}
            </View>
        ) : null}
        {children}
    </View>
);

/** A white card with a thin edge, for a small form or something to read. Never a card inside a card. */
export const Card = ({ children }: { children: ReactNode }) => (
    <View className="gap-4 rounded-panel border border-border bg-paper p-4" style={shadows.card}>
        {children}
    </View>
);

/** A white card with rows and a thin line between them. */
export const Group = ({ children }: { children: ReactNode }) => (
    <View className="rounded-panel border border-border bg-paper py-1" style={shadows.card}>
        {Children.toArray(children).map((child, index) => (
            <View key={index}>
                {index > 0 ? <View className="mx-4 h-px bg-border" /> : null}
                {child}
            </View>
        ))}
    </View>
);

interface RowProps {
    label: string;
    detail?: string;
    icon?: IconName;
    /** A picture or first letters in place of the icon. */
    leading?: ReactNode;
    /** How it stands, under the label. */
    status?: { sign?: Sign; text: string };
    /** At the end of the row in place of the arrow. */
    end?: ReactNode;
    danger?: boolean;
    /** Does something here and opens no page, so it has no arrow. */
    acts?: boolean;
    disabled?: boolean;
    /** When screen readers should hear more than what is written. */
    accessibilityLabel?: string;
    onPress?(): void;
}

/** A line in a Group. Opens something when onPress is given. */
export const Row = ({ label, detail, icon, leading, status, end, danger = false, acts = false, disabled = false, accessibilityLabel, onPress }: RowProps) => (
    <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        disabled={!onPress || disabled}
        onPress={onPress}
        className={clsx("flex-row items-center gap-4 px-4 py-2.5", detail || status || leading ? "min-h-17" : "min-h-14.5", onPress && "active:bg-soft", disabled && "opacity-50")}
    >
        {leading ?? (icon ? <Icon name={icon} color={danger ? "destructive" : "foreground"} /> : null)}
        <View className="flex-1 gap-0.5">
            <Text className={clsx("text-base font-medium", danger ? "text-destructive" : "text-foreground")}>{label}</Text>
            {detail ? <Small>{detail}</Small> : null}
            {status ? <StatusLine sign={status.sign}>{status.text}</StatusLine> : null}
        </View>
        {end ?? (onPress && !danger && !acts ? <Icon name="chevron-right" color="mutedForeground" size={20} /> : null)}
    </Pressable>
);

/** A card of its own that leads somewhere, with a picture or an icon. */
export const LinkCard = ({ label, detail, icon, picture, status, onPress }: { label: string; detail?: string; icon?: IconName; picture?: ReactNode; status?: RowProps["status"]; onPress(): void }) => (
    <Press
        accessibilityRole="button"
        onPress={onPress}
        className={clsx("flex-row items-center gap-3.5 rounded-panel border border-border bg-paper py-2.5 active:bg-soft", picture ? "min-h-20 pl-2.5 pr-3.5" : "min-h-19 px-4")}
        style={shadows.card}
    >
        {picture ? <View className="overflow-hidden rounded-thumb">{picture}</View> : icon ? <Icon name={icon} size={25} /> : null}
        <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-foreground">{label}</Text>
            {detail ? <Small>{detail}</Small> : null}
            {status ? <StatusLine sign={status.sign}>{status.text}</StatusLine> : null}
        </View>
        <Icon name="chevron-right" color="mutedForeground" size={20} />
    </Press>
);

/** Facts on the page itself: a soft name on the left and its value on the right. */
export function Facts({ items }: { items: { label: string; value: string }[] }) {
    const under = useWindowDimensions().fontScale > LARGE_TEXT;
    return (
        <View>
            {items.map(({ label, value }, index) => (
                <View key={label} className={clsx("py-3", under ? "gap-0.5" : "flex-row justify-between gap-4", index > 0 && "border-t border-border")}>
                    <Text className="text-base font-normal text-muted-foreground">{label}</Text>
                    <Text className={clsx("shrink text-base font-semibold text-foreground", !under && "text-right")}>{value}</Text>
                </View>
            ))}
        </View>
    );
}

/** Something to read in a Group: a small name with its value under it. */
export const Fact = ({ label, children }: { label: string; children: string }) => (
    <View className="px-4 py-3">
        <Small>{label}</Small>
        <Body>{children}</Body>
    </View>
);

/** Extra detail in a Group that stays closed until someone wants it. */
export function Disclosure({ title, icon, children, open: startsOpen = false }: { title: string; icon?: IconName; children: ReactNode; open?: boolean }) {
    const [open, setOpen] = useState(startsOpen);
    return (
        <View>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                aria-expanded={open}
                onPress={() => setOpen(!open)}
                className="min-h-14.5 flex-row items-center gap-4 px-4 py-2.5 active:bg-soft"
            >
                {icon ? <Icon name={icon} /> : null}
                <Text className="flex-1 text-base font-medium text-foreground">{title}</Text>
                <Turn on={open}>
                    <Icon name="chevron-down" color="mutedForeground" size={20} />
                </Turn>
            </Pressable>
            {open ? (
                <Enter entering={startsOpen ? undefined : FadeIn.duration(motion.normal)}>
                    <View className="gap-3 px-4 pb-4">{children}</View>
                </Enter>
            ) : null}
        </View>
    );
}
