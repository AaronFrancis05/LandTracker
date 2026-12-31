import { Pressable, Text, View } from "react-native";

import { FieldBox, FieldLabel, FormError, Icon, IconButton, type IconName } from "@/components/ui";
import { t } from "@/i18n";

interface Props {
    label: string;
    icon: IconName;
    /** What was chosen, as people read it. */
    text: string | null;
    /** What it says when nothing is chosen. */
    empty: string;
    error?: string | null;
    onPress(): void;
    onClear?(): void;
}

/** Looks like a field, but opens a picker instead of the keyboard. */
export const PickField = ({ label, icon, text, empty, error, onPress, onClear }: Props) => (
    <View className="gap-2">
        <FieldLabel>{label}</FieldLabel>
        <FieldBox wrong={Boolean(error)}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text ?? empty}`} accessibilityHint={error ?? undefined} onPress={onPress} className="flex-1 flex-row items-center gap-3.5 self-stretch py-3 active:opacity-60">
                <Icon name={icon} />
                <Text className={text ? "flex-1 text-base font-normal text-foreground" : "flex-1 text-base font-normal text-placeholder"}>{text ?? empty}</Text>
            </Pressable>
            {text && onClear ? (
                <View className="-mr-2.5">
                    <IconButton icon="x" size={20} color="mutedForeground" label={`${t("common.clear")}: ${label}`} onPress={onClear} />
                </View>
            ) : null}
        </FieldBox>
        {error ? <FormError>{error}</FormError> : null}
    </View>
);
