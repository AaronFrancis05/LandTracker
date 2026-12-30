import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { Press } from "@/components/motion";
import { Photo, type PhotoName } from "@/components/Photo";
import { Group, Row, Small } from "@/components/ui";
import { guides } from "@/content/guides";
import { localized } from "@/i18n";
import { isVisible } from "@/lib/content";

const photos: Partial<Record<string, PhotoName>> = { "land-types": "farm", "search-letter": "survey", "visit-safely": "road" };
export const guidePhoto = (id: string): PhotoName => photos[id] ?? "plot";

export const visibleGuides = () => guides.filter(isVisible);

interface GuideProps {
    id: string;
    title: string;
    summary: string;
}

const open = (id: string) => router.push({ pathname: "/learn/[id]", params: { id } });

/** A photo with its title under it, straight on the page. */
const GuideTile = ({ id, title, summary, height }: Omit<GuideProps, "summary"> & { summary?: string; height: number }) => (
    <Press accessibilityRole="button" onPress={() => open(id)} className="gap-2 active:opacity-85">
        <View className="overflow-hidden rounded-panel">
            <Photo name={guidePhoto(id)} height={height} />
        </View>
        <View>
            <Text className="text-base font-medium text-foreground">{title}</Text>
            {summary ? <Small>{summary}</Small> : null}
        </View>
    </Press>
);

/** The first guide with a large photo and the others in a list, or all as photos in one line where they are part of a page. */
export function GuideList({ slide = false }: { slide?: boolean }) {
    const all = visibleGuides().map((guide) => ({ id: guide.id, title: localized(guide).title, summary: localized(guide).summary }));
    if (slide)
        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-3 px-4">
                {all.map(({ id, title }) => (
                    <View key={id} style={{ width: 220 }}>
                        <GuideTile id={id} title={title} height={140} />
                    </View>
                ))}
            </ScrollView>
        );
    const [first, ...others] = all;
    return (
        <View className="gap-6">
            {first ? <GuideTile {...first} height={200} /> : null}
            {others.length > 0 ? (
                <Group>
                    {others.map(({ id, title }) => (
                        <Row
                            key={id}
                            leading={
                                <View className="h-14 w-14 overflow-hidden rounded-control">
                                    <Photo name={guidePhoto(id)} height={56} />
                                </View>
                            }
                            label={title}
                            onPress={() => open(id)}
                        />
                    ))}
                </Group>
            ) : null}
        </View>
    );
}
