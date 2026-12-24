import { Linking, Pressable, Text, View } from "react-native";

import { Body, Heading, Notice } from "@/components/ui";
import { isReviewed, type Reviewable } from "@/content/types";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";

/** Every legal statement shows where it comes from and who reviewed it. */
export function Sources({ item }: { item: Reviewable }) {
    return (
        <View className="gap-3">
            {isReviewed(item) ? (
                <Body muted>{t("learn.reviewed", { name: item.reviewedBy ?? "", date: formatDate(item.reviewedOn ?? "") })}</Body>
            ) : (
                <Notice>{t("file.draftNote")}</Notice>
            )}
            {item.sources.length > 0 ? <Heading>{t("learn.sources")}</Heading> : null}
            {item.sources.map((source) => (
                <Pressable key={source.url} accessibilityRole="link" className="min-h-12 justify-center" onPress={() => void Linking.openURL(source.url)}>
                    <Text className="text-base font-sans-bold text-accent-text underline">{source.title}</Text>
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
                    <Text className="w-6 text-base leading-6 font-sans-bold text-accent-text">{index + 1}.</Text>
                    <View className="flex-1">
                        <Body>{step}</Body>
                    </View>
                </View>
            ))}
        </View>
    );
}
