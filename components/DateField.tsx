import { useState } from "react";

import { TextField } from "@/components/ui";
import { t } from "@/i18n";
import { parseDate, today } from "@/lib/format";

const toText = (value: string | null) => value?.split("-").reverse().join("/") ?? "";

interface Props {
    label: string;
    value: string | null;
    onChange(value: string | null): void;
    allowFuture?: boolean;
}

/** A typed date. Reports a value only when it is a real date, or empty. */
export function DateField({ label, value, onChange, allowFuture = false }: Props) {
    const [text, setText] = useState(() => toText(value));
    const [error, setError] = useState<string | null>(null);
    const read = (next: string) => {
        setText(next);
        setError(null);
        if (!next.trim()) return onChange(null);
        const date = parseDate(next);
        if (date && (allowFuture || date <= today())) onChange(date);
    };
    const check = () => {
        if (!text.trim()) return;
        const date = parseDate(text);
        if (!date) setError(t("common.dateWrong"));
        else if (!allowFuture && date > today()) setError(t("common.dateFuture"));
    };
    return <TextField label={label} help={t("common.dateHint")} error={error} value={text} onChangeText={read} onBlur={check} maxLength={10} keyboardType="numbers-and-punctuation" />;
}
