import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Photo, type PhotoName } from "@/components/Photo";
import { guides } from "@/content/guides";
import { localized } from "@/i18n";
import { isVisible } from "@/lib/content";

const photos: Partial<Record<string, PhotoName>> = { "land-types": "farm", "search-letter": "survey", "visit-safely": "road" };
export const guidePhoto = (id: string): PhotoName => photos[id] ?? "plot";

export const visibleGuides = () => guides.filter(isVisible);

function GuideCard({ id, title, summary, narrow }: { id: string; title: string; summary: string; narrow?: boolean }) {
    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/learn/[id]", params: { id } })}
            className="overflow-hidden rounded-panel bg-surface active:opacity-85"
            style={narrow ? { width: 272 } : undefined}
        >
            <Photo name={guidePhoto(id)} height={narrow ? 140 : 176} />
            <View className="gap-1 p-5">
                <Text className="text-lg font-sans-bold text-foreground">{title}</Text>
                <Text className="text-base font-sans text-muted-foreground">{summary}</Text>
            </View>
        </Pressable>
    );
}

/** The guides as photo cards: under each other on their own page, side by side where they are one part of a page. */
export function GuideList({ slide = false }: { slide?: boolean }) {
    const cards = visibleGuides().map((guide) => (
        <GuideCard key={guide.id} id={guide.id} narrow={slide} title={localized(guide).title} summary={localized(guide).summary} />
    ));
    if (!slide) return <View className="gap-4">{cards}</View>;
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-3 px-4">
            {cards}
        </ScrollView>
    );
}
