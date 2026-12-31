import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { Initials } from "@/components/Avatar";
import { DateField } from "@/components/DateField";
import { LandPhoto } from "@/components/LandPhoto";
import { PickField } from "@/components/PickField";
import { Sheet } from "@/components/Sheet";
import { Choices, Group, Hint, Icon, Row, Section, Small, StatusLine, Switch, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";
import { formatDate, formatDayTime, formatNumber, formatUgx } from "@/lib/format";
import { COMPANY_CAN, PERSON_CAN, type Allowed, type Grant, type HelperCard, type LogLine, type Permission, type ProKind } from "@/lib/helpers/types";
import { shortPlace } from "@/lib/landFile";
import type { LandFile } from "@/lib/store/types";

export const KIND_ICONS: Record<ProKind, IconName> = { surveyor: "ruler", company: "building", advocate: "scale" };

/** What a person at Ttaka has seen. Only that, never that somebody is good. */
export function seenWords(card: Pick<HelperCard, "kind" | "certificate_year" | "open_reports">): { sign: "done" | "attention"; text: string } {
    if (card.open_reports > 0) return { sign: "attention", text: card.open_reports === 1 ? t("help.complaint") : t("help.complaints", { count: card.open_reports }) };
    return { sign: "done", text: card.kind === "company" ? t("help.companySeen") : t("help.certificate", { year: card.certificate_year ?? "" }) };
}

export const whereWords = ({ area_name, km }: Pick<HelperCard, "area_name" | "km">) => (km === null ? area_name : t("help.km", { area: area_name, km: formatNumber(Math.round(km)) }));

/** "4.8" with a star. Nothing for somebody nobody has rated yet. */
export const Stars = ({ stars }: { stars: number | null }) =>
    stars === null ? null : (
        <View accessible accessibilityLabel={t("help.stars", { stars: stars.toFixed(1) })} className="flex-row items-center gap-1">
            <Icon filled name="star" color="primary" size={18} />
            <Text className="text-sm font-semibold text-foreground">{stars.toFixed(1)}</Text>
        </View>
    );

export const HelperRow = ({ helper, end, onPress }: { helper: HelperCard; end?: ReactNode; onPress(): void }) => (
    <Row
        leading={<Initials name={helper.name} size={56} />}
        label={helper.name}
        detail={whereWords(helper)}
        status={seenWords(helper)}
        end={end ?? <Stars stars={helper.stars} />}
        accessibilityLabel={[helper.name, whereWords(helper), seenWords(helper).text, helper.stars === null ? "" : t("help.stars", { stars: helper.stars.toFixed(1) })].filter(Boolean).join(". ")}
        onPress={onPress}
    />
);

/** The land a question is about, with its picture. */
export const LandRow = ({ file, onPress }: { file: LandFile; onPress?(): void }) => (
    <Group>
        <Row
            leading={
                <View className="overflow-hidden rounded-thumb">
                    <LandPhoto fileId={file.id} width={64} height={64} />
                </View>
            }
            label={file.title}
            detail={[shortPlace(file), file.size_m2 ? t("ask.size", { size: formatNumber(file.size_m2) }) : t("ask.noSize")].filter(Boolean).join(". ")}
            onPress={onPress}
        />
    </Group>
);

/** Chooses one of several, in a sheet. For when chips would fill the page. */
export function PickOne<T extends string>({ label, icon, value, options, onChange }: { label: string; icon: IconName; value: T | null; options: { value: T; label: string; help?: string }[]; onChange(value: T): void }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <PickField label={label} icon={icon} text={options.find((option) => option.value === value)?.label ?? null} empty={t("common.choose")} onPress={() => setOpen(true)} />
            {open ? (
                <Sheet title={label} onClose={() => setOpen(false)}>
                    <Choices<T>
                        value={value}
                        options={options}
                        onChange={(next) => {
                            onChange(next);
                            setOpen(false);
                        }}
                    />
                </Sheet>
            ) : null}
        </>
    );
}

// ---------------------------------------------------------------- what somebody may do
const wordsOf: Record<Permission, { label: TextKey; help?: TextKey }> = {
    can_visit: { label: "can.can_visit" }, can_message: { label: "can.can_message", help: "can.can_messageHelp" }, can_photo: { label: "can.can_photo" }, can_change_price: { label: "can.can_change_price", help: "can.can_change_priceHelp" },
    can_video: { label: "can.can_video" }, can_see_price: { label: "can.can_see_price" }, can_read_messages: { label: "can.can_read_messages" },
};
const never: Record<Grant["kind"], TextKey[]> = { company: ["can.neverMoney", "can.neverSign", "can.neverHide"], person: ["can.neverReceive", "can.neverAgree", "can.neverSign"] };

export const permissionsOf = (kind: Grant["kind"]): readonly Permission[] => (kind === "company" ? COMPANY_CAN : PERSON_CAN);
export const permissionName = (kind: Grant["kind"], one: Permission) => t(kind === "person" && one === "can_visit" ? "can.person_visit" : wordsOf[one].label);

interface LimitsProps {
    kind: Grant["kind"];
    can: Allowed;
    endsOn: string | null;
    endsWrong?: string | null;
    onCan(can: Allowed): void;
    onEnds(day: string | null): void;
}
/** Every switch is off until the owner turns it on. What they can never do is written, and is not a setting. */
export function Limits({ kind, can, endsOn, endsWrong, onCan, onEnds }: LimitsProps) {
    return (
        <>
            <Group>
                {permissionsOf(kind).map((one) => {
                    const { help } = wordsOf[one];
                    return <Switch key={one} label={permissionName(kind, one)} detail={help && t(help)} value={can[one]} onChange={(on) => onCan({ ...can, [one]: on })} />;
                })}
            </Group>
            <Section title={t("can.never")}>
                <View className="gap-3">
                    {never[kind].map((key) => (
                        <View key={key} className="flex-row items-center gap-3">
                            <Icon name="ban" color="mutedForeground" size={21} />
                            <Text className="flex-1 text-base font-normal text-foreground">{t(key)}</Text>
                        </View>
                    ))}
                </View>
            </Section>
            <DateField future label={t("can.ends")} value={endsOn} onChange={onEnds} error={endsWrong} />
        </>
    );
}

export function grantStatus({ status, ends_on }: Pick<Grant, "status" | "ends_on">): { sign: "done" | "attention" | "todo"; text: string } {
    const text = t(`grant.status.${status}`, { date: formatDate(ends_on) });
    return { sign: status === "active" ? "done" : status === "asked" ? "attention" : "todo", text };
}
export const GrantRow = ({ grant }: { grant: Grant }) => (
    <Row leading={<Initials name={grant.name} size={46} />} label={grant.name} detail={grant.relation ?? undefined} status={grantStatus(grant)} onPress={() => router.push({ pathname: "/grant/[id]", params: { id: grant.id } })} />
);

// ---------------------------------------------------------------- what was done, on a line down the page
const quiet = new Set<LogLine["action"]>(["chosen", "changed", "stopped", "declined", "visit_declined", "visit_cancelled", "visit_asked"]);

/** Several messages or photos after each other are one line. */
function gather(log: readonly LogLine[]): { first: LogLine; count: number }[] {
    const lines: { first: LogLine; count: number }[] = [];
    for (const line of log) {
        const last = lines.at(-1);
        const same = last && last.first.action === line.action && (line.action === "message" || line.action === "photo") && formatDate(last.first.at) === formatDate(line.at);
        if (same) last.count++;
        else lines.push({ first: line, count: 1 });
    }
    return lines;
}

function detailOf({ first }: { first: LogLine }): string {
    const { detail, action, at } = first;
    const extra =
        action === "price" && detail.from && detail.to
            ? t("log.priceTo", { from: formatUgx(detail.from), to: formatUgx(detail.to) })
            : detail.visit_at
              ? t("log.onDay", { day: formatDayTime(detail.visit_at) })
              : action === "message"
                ? t("log.canRead")
                : "";
    return [formatDate(at), extra].filter(Boolean).join(". ");
}

type Mark = "done" | "quiet" | "now" | "todo";
const markLook: Record<Mark, string> = { done: "bg-primary", quiet: "bg-sage", now: "border-2 border-primary bg-paper", todo: "border-2 border-control bg-paper" };

/** One step on a line down the page. The line goes on until the last step. */
export function LineStep({ mark, title, detail, last, onPress }: { mark: Mark; title: string; detail?: string; last: boolean; onPress?(): void }) {
    const inside = (
        <>
            {last ? null : <View className={mark === "done" && onPress ? "absolute bottom-0 left-[14px] top-8 w-0.5 bg-primary" : "absolute bottom-0 left-[14px] top-8 w-0.5 bg-border"} />}
            <View className={`h-[30px] w-[30px] items-center justify-center rounded-full ${markLook[mark]}`}>
                {mark === "done" ? <Icon name="check" color="onPrimary" size={18} line={2.2} /> : mark === "quiet" ? <Icon name="circle-dot" color="primary" size={18} line={2.2} /> : mark === "now" ? <View className="h-3 w-3 rounded-full bg-primary" /> : null}
            </View>
            <View className="flex-1 gap-0.5 pb-4">
                <Text className="text-base font-semibold text-foreground">{title}</Text>
                {detail ? <Small>{detail}</Small> : null}
            </View>
        </>
    );
    if (!onPress) return <View className="min-h-[72px] flex-row gap-4">{inside}</View>;
    return (
        <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[72px] flex-row gap-4 active:opacity-70">
            {inside}
            <Icon name="chevron-right" size={20} />
        </Pressable>
    );
}

export const HelperLog = ({ log }: { log: readonly LogLine[] }) => {
    const lines = gather(log);
    return lines.length === 0 ? (
        <Hint icon="clock">{t("grant.empty")}</Hint>
    ) : (
        <View accessibilityRole="list">
            {lines.map((line, index) => {
                const { action } = line.first;
                const many = line.count > 1 && (action === "message" || action === "photo");
                const title = many ? t(action === "message" ? "log.messages" : "log.photos", { count: line.count }) : t(`log.${action}`);
                return <LineStep key={line.first.id} mark={quiet.has(action) ? "quiet" : "done"} title={title} detail={detailOf(line)} last={index === lines.length - 1} />;
            })}
        </View>
    );
};

/** A small name, a value and how it stands. */
export const SeenRow = ({ label, seen }: { label: string; seen: string | null }) => <Row label={label} end={<View className="max-w-[55%]"><StatusLine sign={seen ? "done" : "todo"}>{seen ?? t("helper.notYet")}</StatusLine></View>} />;

/** A number that people look for first, in a row of cards. */
export const NumberCard = ({ value, label }: { value: string; label: string }) => (
    <View className="min-w-[96px] flex-1 items-center gap-0.5 rounded-photo border border-border bg-paper px-1.5 py-4">
        <Text className="text-center text-xl font-bold text-foreground">{value}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit className="text-center text-xs font-normal text-muted-foreground">{label}</Text>
    </View>
);
