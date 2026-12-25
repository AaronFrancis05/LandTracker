import { Linking, Pressable, Text, View } from "react-native";

import { Body, Heading, Notice } from "@/components/ui";
import { isReviewed, type Reviewable } from "@/content/types";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";

/** Goes at the top, where it is seen before the text it is about. */
export const DraftNote = ({ item }: { item: Reviewable }) => (isReviewed(item) ? null : <Notice tone="warning">{t("file.draftNote")}</Notice>);

/** Every legal statement shows where it comes from and who reviewed it. */
export function Sources({ item }: { item: Reviewable }) {
    return (
        <View className="gap-3">
            {isReviewed(item) ? (
                <Body muted>{t("learn.reviewed", { name: item.reviewedBy ?? "", date: formatDate(item.reviewedOn ?? "") })}</Body>
            ) : null}
            {item.sources.length > 0 ? <Heading>{t("learn.sources")}</Heading> : null}
            {item.sources.map((source) => (
                <Pressable key={source.url} accessibilityRole="link" className="min-h-12 justify-center" onPress={() => void Linking.openURL(source.url)}>
                    <Text className="text-base font-sans-bold text-primary underline">{source.title}</Text>
                </Pressable>
            ))}
        </View>
    );
}

export function Steps({ steps }: { steps: string[] }) {
    return (
        <View className="gap-3">
            {steps.map((step, index) => (
                <View key={step} className="flex-row gap-3">
                    <Text className="w-6 text-base font-sans-bold text-primary">{index + 1}.</Text>
                    <View className="flex-1">
                        <Body>{step}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
