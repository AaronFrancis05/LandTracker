import { Linking, Pressable, Text, View } from "react-native";

import { Body, Heading, Icon, Notice, Small } from "@/components/ui";
import { isReviewed, type Reviewable } from "@/content/types";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";

/** Goes at the top, where it is seen before the text it is about. */
export const DraftNote = ({ item }: { item: Reviewable }) => (isReviewed(item) ? null : <Notice icon="scales" iconColor="warning">{t("file.draftNote")}</Notice>);

/** Every legal statement shows where it comes from and who reviewed it. */
export function Sources({ item }: { item: Reviewable }) {
    return (
        <View className="gap-3">
            {isReviewed(item) ? (
                <Small>{t("learn.reviewed", { name: item.reviewedBy ?? "", date: formatDate(item.reviewedOn ?? "") })}</Small>
            ) : null}
            {item.sources.length > 0 ? <Heading>{t("learn.sources")}</Heading> : null}
            {item.sources.map((source) => (
                <Pressable key={source.url} accessibilityRole="link" className="min-h-12 flex-row items-center gap-3 active:opacity-60" onPress={() => void Linking.openURL(source.url)}>
                    <Text className="flex-1 text-base font-sans text-primary underline">{source.title}</Text>
                    <Icon name="arrow-square-out" color="primary" size={20} />
                </Pressable>
            ))}
        </View>
    );
}

export function Steps({ steps }: { steps: string[] }) {
    return (
        <View className="gap-5">
            {steps.map((step, index) => (
                <View key={step} className="flex-row gap-4">
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
                        <Text className="text-sm font-sans-bold text-primary">{index + 1}</Text>
                    </View>
                    <View className="flex-1 pt-1">
                        <Body>{step}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
