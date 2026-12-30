import { createElement, type ComponentProps } from "react";
import { Text, View } from "react-native";

import type { DateField as PhoneDateField, TimeField as PhoneTimeField } from "@/components/DateField";
import { FormError } from "@/components/ui";
import { colors, fontSizes, radii, spacing } from "@/constants/theme";
import { today } from "@/lib/format";

interface Props {
    type: "date" | "time";
    label: string;
    value: string;
    error?: string | null;
    min?: string;
    max?: string;
    onChange(value: string): void;
}

const look = { height: spacing[13], padding: `0 ${spacing[4]}px`, border: `1px solid ${colors.control}`, borderRadius: radii.control, background: colors.paper, color: colors.foreground, fontFamily: "inherit", fontSize: fontSizes.base[0] };

/** On the web the browser has its own calendar and clock. */
const Field = ({ label, error, onChange, ...input }: Props) => (
    <View className="gap-2">
        <Text className="text-base font-medium text-foreground">{label}</Text>
        {createElement("input", { ...input, "aria-label": label, style: look, onChange: (event: { target: { value: string } }) => onChange(event.target.value) })}
        {error ? <FormError>{error}</FormError> : null}
    </View>
);

export const DateField = ({ value, onChange, future = false, ...rest }: ComponentProps<typeof PhoneDateField>) => (
    <Field {...rest} type="date" value={value ?? ""} {...(future ? { min: today() } : { max: today() })} onChange={(day) => onChange(day || null)} />
);

export const TimeField = (props: ComponentProps<typeof PhoneTimeField>) => <Field {...props} type="time" />;
