import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { isRunningInExpoGo } from "expo";
import { useState } from "react";
import { Platform } from "react-native";

import { PickField } from "@/components/PickField";
import { Sheet } from "@/components/Sheet";
import { colors } from "@/constants/theme";
import { t } from "@/i18n";
import { atTime, formatDate, formatTime, today } from "@/lib/format";

interface PickerProps {
    mode: "date" | "time";
    title: string;
    start: Date;
    first?: Date;
    last?: Date;
    onPick(date: Date): void;
}

/** The phone's own calendar or clock. On Android it is a window that opens by itself, on an iPhone it is put in a sheet. */
function usePicker({ mode, title, start, first, last, onPick }: PickerProps) {
    const [open, setOpen] = useState(false);
    const limits = { minimumDate: first, maximumDate: last };
    const show = () => {
        if (Platform.OS !== "android") return setOpen(true);
        DateTimePickerAndroid.open({
            mode,
            title,
            value: start,
            is24Hour: true,
            // The newest look needs our own theme (plugins/with-material-theme.js), which Expo Go does not have.
            design: isRunningInExpoGo() ? "default" : "material",
            positiveButton: { label: t("common.choose"), textColor: colors.primary },
            negativeButton: { label: t("common.cancel"), textColor: colors.primary },
            onValueChange: (_, date) => onPick(date),
            onDismiss: () => undefined,
            ...(mode === "date" && limits),
        });
    };
    const sheet = open ? (
        <Sheet title={title} onClose={() => setOpen(false)}>
            <DateTimePicker mode={mode} value={start} display={mode === "date" ? "inline" : "spinner"} accentColor={colors.primary} themeVariant="light" onValueChange={(_, date) => onPick(date)} {...(mode === "date" && limits)} />
        </Sheet>
    ) : null;
    return { show, sheet };
}

/** Noon, so that the day stays the same in every time zone. */
const noon = (day: string) => new Date(`${day}T12:00:00`);

interface DateProps {
    label: string;
    /** YYYY-MM-DD */
    value: string | null;
    onChange(value: string | null): void;
    /** For something that will happen, such as a visit. Otherwise only days up to today can be chosen. */
    future?: boolean;
    error?: string | null;
}

export function DateField({ label, value, onChange, future = false, error }: DateProps) {
    const now = noon(today());
    const { show, sheet } = usePicker({ mode: "date", title: label, start: value ? noon(value) : now, first: future ? now : undefined, last: future ? undefined : now, onPick: (date) => onChange(today(date)) });
    return (
        <>
            <PickField icon="calendar-blank" label={label} text={value ? formatDate(value) : null} empty={t("common.chooseDate")} error={error} onPress={show} onClear={() => onChange(null)} />
            {sheet}
        </>
    );
}

interface TimeProps {
    label: string;
    /** "10:00", or nothing yet. */
    value: string;
    onChange(value: string): void;
    error?: string | null;
}

export function TimeField({ label, value, onChange, error }: TimeProps) {
    const start = atTime(today(), value || "10:00") ?? new Date();
    const { show, sheet } = usePicker({ mode: "time", title: label, start, onPick: (date) => onChange(formatTime(date.toISOString())) });
    return (
        <>
            <PickField icon="clock" label={label} text={value || null} empty={t("common.chooseTime")} error={error} onPress={show} />
            {sheet}
        </>
    );
}
