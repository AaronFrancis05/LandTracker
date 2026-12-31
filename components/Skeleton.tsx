import { clsx } from "clsx";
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

const Block = ({ height, className = "rounded-photo" }: { height: number; className?: string }) => <View className={clsx("bg-soft", className)} style={{ height }} />;

const RowShape = ({ icon = false, wide = false }: { icon?: boolean; wide?: boolean }) => (
    <View className="min-h-17 flex-row items-center gap-4 px-4 py-2.5">
        {icon ? <View className="size-6 rounded bg-soft" /> : null}
        <View className="flex-1">
            <Line width={wide ? "70%" : "50%"} />
            <Line size="sm" width={wide ? "45%" : "60%"} />
        </View>
    </View>
);

/** A photo with a few words beside it. */
const PhotoRow = ({ wide = false }: { wide?: boolean }) => (
    <View className="flex-row items-center gap-4">
        <View className="h-19 w-[88px] rounded-thumb bg-soft" />
        <View className="flex-1">
            <Line width={wide ? "80%" : "60%"} />
            <Line size="sm" width="40%" />
            <Line size="sm" width={wide ? "50%" : "65%"} />
        </View>
    </View>
);

const Bubble = ({ mine = false, lines }: { mine?: boolean; lines: number }) => (
    <View className={clsx("w-3/4 rounded-tab px-4 py-3", mine ? "self-end bg-selected" : "self-start border border-border bg-paper")}>
        {Array.from({ length: lines }, (_, index) => (
            <Line key={index} width={index === lines - 1 ? "55%" : "100%"} />
        ))}
    </View>
);

/** The outline of what a page will show. */
const shapes = {
    /** My land: the newest land with its photo, and the others in rows. */
    land: (
        <View className="gap-5">
            <View className="gap-3">
                <Block height={138} />
                <View>
                    <Line size="xl" width="70%" />
                    <Line width="45%" />
                </View>
                <Block height={7} className="rounded" />
                <Block height={58} className="rounded-control" />
            </View>
            <PhotoRow wide />
            <PhotoRow />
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
    photoRows: (
        <View className="gap-5">
            <PhotoRow wide />
            <PhotoRow />
            <PhotoRow wide />
        </View>
    ),
    listings: (
        <View className="gap-4.5">
            {[0, 1].map((key) => (
                <View key={key} className="overflow-hidden rounded-panel border border-border bg-paper">
                    <Block height={168} className="" />
                    <View className="p-4">
                        <Line size="xl" width="35%" />
                        <Line width="60%" />
                    </View>
                </View>
            ))}
        </View>
    ),
    /** One listing in front of the map. */
    listingCard: (
        <View className="flex-row items-center gap-3.5 rounded-panel bg-paper p-3">
            <View className="h-21 w-[100px] rounded-thumb bg-soft" />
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
            <View className="flex-row gap-2.5">
                {[0, 1, 2].map((key) => (
                    <View key={key} className="h-19 flex-1 rounded-field bg-soft" />
                ))}
            </View>
            <Block height={72} className="rounded-panel" />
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
    /** Someone's own page: the round photo, the name and a few rows. */
    person: (
        <View className="gap-6 pt-2">
            <View className="items-center gap-4">
                <View className="size-28 rounded-full bg-soft" />
                <View className="w-1/2">
                    <Line size="2xl" width="100%" />
                </View>
            </View>
            <Group>
                <RowShape icon />
                <RowShape icon wide />
                <RowShape icon />
            </Group>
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
            <Block height={360} className="rounded-panel" />
        </View>
    ),
} satisfies Record<string, ReactNode>;

/** One slow breath for the whole outline. It says that something is on its way without asking to be looked at. */
function Pulse({ children }: { children: ReactNode }) {
    const still = useReducedMotion();
    const light = useSharedValue(1);
    useEffect(() => {
        if (still) return;
        light.set(withRepeat(withTiming(0.6, { duration: motion.pulse, easing: Easing.inOut(Easing.quad) }), -1, true));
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

export type LoadingShape = keyof typeof shapes;

/** Shown while a page reads something from the internet. Screen readers hear "Loading". */
export const Loading = ({ shape }: { shape: LoadingShape }) => (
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
