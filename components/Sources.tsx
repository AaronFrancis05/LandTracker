import { Linking, Pressable, Text, View } from "react-native";

import { Heading, Icon, Small } from "@/components/ui";
import { isReviewed, type Reviewable } from "@/content/types";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";

/** Goes at the top, where it is seen before the text it is about. */
export const DraftNote = ({ item }: { item: Reviewable }) => (isReviewed(item) ? null : <DraftLine />);

/** One quiet line, but always in view. */
export const DraftLine = () => (
    <View className="flex-row gap-3">
        <View className="pt-px">
            <Icon name="info" color="mutedForeground" size={20} />
        </View>
        <View className="flex-1">
            <Small>{t("file.draftNote")}</Small>
        </View>
    </View>
);

/** Every legal statement shows where it comes from and who reviewed it. */
export function Sources({ item }: { item: Reviewable }) {
    return (
        <View className="gap-2">
            {isReviewed(item) ? <Small>{t("learn.reviewed", { name: item.reviewedBy ?? "", date: formatDate(item.reviewedOn ?? "") })}</Small> : null}
            {item.sources.length > 0 ? <Heading>{t("learn.sources")}</Heading> : null}
            {item.sources.map((source) => (
                <Pressable key={source.url} accessibilityRole="link" className="min-h-12 flex-row items-center gap-3 active:opacity-60" onPress={() => void Linking.openURL(source.url)}>
                    <Text className="flex-1 text-md font-semibold text-primary">{source.title}</Text>
                    <Icon name="external-link" color="primary" size={20} />
                </Pressable>
            ))}
        </View>
    );
}

/** What to do, one after the other, each with its number in a soft circle. */
export function Steps({ steps }: { steps: string[] }) {
    // One thing to do is not a list.
    if (steps.length === 1) return <Text className="text-base font-normal text-foreground">{steps[0]}</Text>;
    return (
        <View className="gap-4">
            {steps.map((step, index) => (
                <View key={step} className="flex-row gap-4">
                    <View className="h-8.5 min-w-8.5 items-center justify-center rounded-full bg-sage px-1.5">
                        <Text className="text-base font-bold text-foreground">{index + 1}</Text>
                    </View>
                    <Text className="flex-1 pt-1 text-base font-normal text-foreground">{step}</Text>
                </View>
            ))}
        </View>
    );
}
