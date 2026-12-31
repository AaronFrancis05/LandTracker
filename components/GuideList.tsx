import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Press } from "@/components/motion";
import { Photo, type PhotoName } from "@/components/Photo";
import { Icon, LargeText, Small } from "@/components/ui";
import { colors, shadows } from "@/constants/theme";
import { guides } from "@/content/guides";
import type { GuideContent } from "@/content/types";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

const photos: Partial<Record<string, PhotoName>> = { "land-types": "learn", "search-letter": "survey", "visit-safely": "road" };
export const guidePhoto = (id: string): PhotoName => photos[id] ?? "grass";

export const visibleGuides = () => guides.filter(isVisible);

const WORDS_A_MINUTE = 130;
const wordsIn = (guide: GuideContent) => {
    const { summary, sections } = localized(guide);
    return [summary, ...sections.flatMap((section) => [section.heading, ...(section.paragraphs ?? []), ...(section.steps ?? [])])].join(" ");
};
/** How long it takes to read slowly. */
export const readTime = (guide: GuideContent) => t("learn.minutes", { count: Math.max(2, Math.round(wordsIn(guide).split(/\s+/).length / WORDS_A_MINUTE)) });

/** Guides with these letters in them. */
export const findGuides = (text: string) => {
    const wanted = text.trim().toLowerCase();
    return visibleGuides().filter((guide) => `${localized(guide).title} ${wordsIn(guide)}`.toLowerCase().includes(wanted));
};

const open = (id: string) => router.push({ pathname: "/learn/[id]", params: { id } });

/** The guide to read first: a large photo with its name on it. */
export const GuideHero = ({ guide }: { guide: GuideContent }) => (
    <Press accessibilityRole="button" onPress={() => open(guide.id)} className="h-[246px] justify-end overflow-hidden rounded-[16px] active:opacity-90">
        <View style={StyleSheet.absoluteFill}>
            <Photo name={guidePhoto(guide.id)} height={246} />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <LinearGradient id="hero" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0.35" stopColor={colors.shade} stopOpacity={0} />
                        <Stop offset="0.68" stopColor={colors.shade} stopOpacity={0.82} />
                        <Stop offset="1" stopColor={colors.shade} stopOpacity={0.94} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#hero)" />
            </Svg>
        </View>
        <View className="flex-row items-center justify-between gap-3 p-4">
            <View className="flex-1 gap-1">
                <LargeText size="xl" most={1.3} className="font-semibold text-on-dark">
                    {localized(guide).title}
                </LargeText>
                <Text className="text-md font-normal text-on-dark">{readTime(guide)}</Text>
            </View>
            <View className="h-10 w-10 items-center justify-center rounded-full bg-paper">
                <Icon name="arrow-right" size={21} />
            </View>
        </View>
    </Press>
);

/** A guide with its photo beside it. */
export const GuideCard = ({ guide }: { guide: GuideContent }) => (
    <Press accessibilityRole="button" onPress={() => open(guide.id)} className="flex-row gap-3.5 active:opacity-80">
        <View className="w-[104px] self-stretch overflow-hidden rounded-field">
            <View style={StyleSheet.absoluteFill}>
                <Photo name={guidePhoto(guide.id)} height={200} />
            </View>
        </View>
        <View className="min-h-[114px] flex-1 flex-row items-center gap-1 rounded-photo border border-border bg-paper py-3 pl-4 pr-2.5" style={shadows.card}>
            <View className="flex-1 gap-1">
                <Text className="text-base font-semibold text-foreground">{localized(guide).title}</Text>
                <Small>{readTime(guide)}</Small>
            </View>
            <Icon name="chevron-right" color="mutedForeground" size={18} />
        </View>
    </Press>
);
