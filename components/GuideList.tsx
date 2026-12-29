import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { Appear, Press } from "@/components/motion";
import { Photo, type PhotoName } from "@/components/Photo";
import { Icon } from "@/components/ui";
import { spacing } from "@/constants/theme";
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
const GuideTile = ({ id, title, height }: Omit<GuideProps, "summary"> & { height: number }) => (
    <Press accessibilityRole="button" onPress={() => open(id)} className="gap-3 active:opacity-85">
        <View className="overflow-hidden rounded-panel">
            <Photo name={guidePhoto(id)} height={height} />
        </View>
        <Text className="text-base font-sans-bold text-foreground">{title}</Text>
    </Press>
);

/** The first guide, large. Its words stand on a white tile on the photo. */
const FirstGuide = ({ id, title, summary }: GuideProps) => (
    <Press accessibilityRole="button" onPress={() => open(id)} className="overflow-hidden rounded-panel active:opacity-85">
        <View className="absolute inset-0">
            <Photo name={guidePhoto(id)} height={600} />
        </View>
        <View className="flex-row items-center gap-3 rounded-panel bg-paper p-5" style={{ margin: spacing[3], marginTop: 190 }}>
            <View className="flex-1 gap-1">
                <Text className="text-lg font-display text-foreground">{title}</Text>
                <Text className="text-sm font-sans text-muted-foreground">{summary}</Text>
            </View>
            <Icon name="arrow-right" />
        </View>
    </Press>
);

/** The guides as photos: the first one large and the others two beside each other, or all in one line where they are part of a page. */
export function GuideList({ slide = false }: { slide?: boolean }) {
    const large = useWindowDimensions().fontScale > 1.25;
    const all = visibleGuides().map((guide) => ({ id: guide.id, title: localized(guide).title, summary: localized(guide).summary }));
    if (slide)
        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-3 px-4">
                {all.map(({ id, title }) => (
                    <View key={id} style={{ width: 232 }}>
                        <GuideTile id={id} title={title} height={168} />
                    </View>
                ))}
            </ScrollView>
        );
    const [first, ...others] = all;
    return (
        <View className="gap-6">
            {first ? <Appear><FirstGuide {...first} /></Appear> : null}
            <View className="flex-row flex-wrap justify-between gap-y-6">
                {others.map(({ id, title }, index) => (
                    <Appear key={id} index={index + 1} style={large ? styles.whole : styles.half}>
                        <GuideTile id={id} title={title} height={large ? 200 : 132} />
                    </Appear>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({ half: { width: "48%" }, whole: { width: "100%" } });
