import { Children, useEffect, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { Enter } from "@/components/motion";
import { Group } from "@/components/ui";
import { fontSizes, motion } from "@/constants/theme";
import { t } from "@/i18n";

/** A grey line where words will be. It is as high as a line of those words, so nothing jumps when they come. */
function Line({ size = "base", width }: { size?: keyof typeof fontSizes; width: `${number}%` }) {
    const [letters, line] = fontSizes[size];
    const { fontScale } = useWindowDimensions();
    return (
        <View className="justify-center" style={{ height: line * fontScale }}>
            <View className="rounded bg-soft" style={{ width, height: letters * 0.75 * fontScale }} />
        </View>
    );
}

const Block = ({ height }: { height: number }) => <View className="rounded-panel bg-soft" style={{ height }} />;

const RowShape = ({ icon = false, wide = false }: { icon?: boolean; wide?: boolean }) => (
    <View className="min-h-14 flex-row items-center gap-3 px-4 py-3">
        {icon ? <View className="size-6 rounded bg-soft" /> : null}
        <View className="flex-1">
            <Line width={wide ? "70%" : "50%"} />
            <Line size="sm" width={wide ? "45%" : "60%"} />
        </View>
    </View>
);

const Bubble = ({ mine = false, lines }: { mine?: boolean; lines: number }) => (
    <View className={`w-3/4 rounded-panel bg-surface px-4 py-3 ${mine ? "self-end" : "self-start"}`}>
        {Array.from({ length: lines }, (_, index) => (
            <Line key={index} width={index === lines - 1 ? "55%" : "100%"} />
        ))}
    </View>
);

const FactShape = () => (
    <View className="border-b border-border py-3">
        <Line width="40%" />
    </View>
);

/** The outline of what a page will show. */
const shapes = {
    /** My land: the green card with the newest land, and the other land files. */
    land: (
        <View className="gap-4">
            <Block height={268} />
            <Group>
                <RowShape />
                <RowShape wide />
            </Group>
        </View>
    ),
    rows: (
        <Group>
            <RowShape />
            <RowShape wide />
            <RowShape />
            <RowShape wide />
        </Group>
    ),
    iconRows: (
        <Group>
            <RowShape icon />
            <RowShape icon wide />
            <RowShape icon />
        </Group>
    ),
    listings: (
        <View className="gap-8">
            {[0, 1].map((key) => (
                <View key={key} className="gap-3">
                    <Block height={260} />
                    <View>
                        <Line size="xl" width="35%" />
                        <Line width="60%" />
                        <Line size="sm" width="75%" />
                    </View>
                </View>
            ))}
        </View>
    ),
    /** One listing in front of the map. */
    listingCard: (
        <View className="w-[300px] flex-row items-center gap-3 rounded-panel bg-paper p-2">
            <View className="size-24 rounded-control bg-soft" />
            <View className="flex-1">
                <Line width="60%" />
                <Line size="sm" width="90%" />
                <Line size="sm" width="40%" />
            </View>
        </View>
    ),
    /** Under the photo of one listing: the price, the place and the facts. */
    listing: (
        <View className="gap-5">
            <View>
                <Line size="2xl" width="45%" />
                <Line width="70%" />
            </View>
            <View>
                <FactShape />
                <FactShape />
                <FactShape />
            </View>
            <View>
                <Line width="100%" />
                <Line width="85%" />
            </View>
        </View>
    ),
    line: <Line width="80%" />,
    messages: (
        <View className="gap-4">
            <Bubble lines={2} />
            <Bubble mine lines={1} />
            <Bubble lines={3} />
        </View>
    ),
    page: (
        <View className="gap-6">
            <View>
                <Line width="100%" />
                <Line width="65%" />
            </View>
            <Group>
                <RowShape />
                <RowShape wide />
                <RowShape />
            </Group>
        </View>
    ),
    /** A few words with a map or a large photo under them. */
    map: (
        <View className="gap-6">
            <View>
                <Line width="100%" />
                <Line width="65%" />
            </View>
            <Block height={360} />
        </View>
    ),
} satisfies Record<string, ReactNode>;

/** One slow pulse for the whole outline. It says that something is on its way without asking to be looked at. */
function Pulse({ children }: { children: ReactNode }) {
    const still = useReducedMotion();
    const light = useSharedValue(1);
    useEffect(() => {
        if (still) return;
        light.set(withRepeat(withTiming(0.5, { duration: motion.pulse, easing: Easing.inOut(Easing.quad) }), -1, true));
        return () => cancelAnimation(light);
    }, [still, light]);
    const style = useAnimatedStyle(() => ({ opacity: light.get() }));
    return (
        // It comes in after a moment, so an answer that is there at once does not make the page flash.
        <Enter entering={FadeIn.duration(motion.quick).delay(motion.normal)}>
            <Animated.View style={style}>{Children.only(children)}</Animated.View>
        </Enter>
    );
}

/** Shown while a page reads something from the internet. Screen readers hear "Loading". */
export const Loading = ({ shape }: { shape: keyof typeof shapes }) => (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t("common.loading")}>
        <Pulse>{shapes[shape]}</Pulse>
    </View>
);

/** The place of the photo at the top of a page. */
export const LoadingPhoto = ({ height }: { height: number }) => (
    <Pulse>
        <View className="bg-soft" style={{ height }} />
    </Pulse>
);
