import { Pressable, Text, View } from "react-native";

import { ErrorSign, FormError, Icon, type IconName } from "@/components/ui";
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
        <Text className="text-sm font-medium text-foreground">{label}</Text>
        <View className={`min-h-13 flex-row items-center rounded-control border bg-paper ${error ? "border-2 border-destructive" : "border-control"}`}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text ?? empty}`} accessibilityHint={error ?? undefined} onPress={onPress} className="flex-1 flex-row items-center gap-3 self-stretch py-3 pl-4 active:opacity-60">
                <Icon name={icon} color="mutedForeground" />
                <Text className={`flex-1 text-base font-normal ${text ? "text-foreground" : "text-placeholder"}`}>{text ?? empty}</Text>
                {error ? <View className="pr-4"><ErrorSign /></View> : null}
            </Pressable>
            {text && onClear ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`${t("common.clear")}: ${label}`} onPress={onClear} className="h-12 w-12 items-center justify-center active:opacity-60">
                    <Icon name="x-bold" color="mutedForeground" size={18} />
                </Pressable>
            ) : null}
        </View>
        {error ? <FormError>{error}</FormError> : null}
    </View>
);
