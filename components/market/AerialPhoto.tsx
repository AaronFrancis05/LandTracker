import { useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Pill } from "@/components/LandCard";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { colors, motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { formatUgxShort } from "@/lib/format";
import { edgesAt, frame, middle, outlinePath, toPoints, type Aerial, type Point } from "@/lib/market/outline";

interface OutlineProps {
    points: Point[];
    width: number;
    height: number;
    small?: boolean;
    /** Off while the corners are being marked: the next corner has to be seen. */
    dim?: boolean;
}

/** The land stays bright and the ground around it goes darker, so the plot is seen first and white words can be read. */
export function Outline({ points, width, height, small = false, dim = true }: OutlineProps) {
    const land = outlinePath(points, width, height);
    return (
        <Svg width={width} height={height}>
            {dim ? <Path d={`M0 0H${width}V${height}H0Z${land}`} fill={colors.foreground} fillOpacity={0.5} fillRule="evenodd" /> : null}
            <Path d={land} fill={colors.beacon} fillOpacity={0.12} stroke={colors.onDark} strokeWidth={small ? 2 : 3} strokeDasharray={small ? "5 4" : "13 8"} strokeLinejoin="round" />
        </Svg>
    );
}

interface Props {
    aerial: Aerial;
    width: number;
    height: number;
    /** Written over the photo: the place, and the price on a sign that stands on the land. */
    words?: { place: string; price: number; underOffer?: boolean };
    small?: boolean;
    /** Off for the reviewer, who compares the land around it too. */
    dim?: boolean;
}

/** The seller's photo from above with the land outlined. Always say near it that the line is the seller's drawing (listing.aerialNote). */
export function AerialPhoto({ aerial, width, height, words, small = false, dim = true }: Props) {
    const points = toPoints(aerial.outline);
    const photo = frame(aerial, { width, height }, words ? 0.62 : 0.5);
    const [wordsEnd, setWordsEnd] = useState(0);
    const land = middle(points);
    const edges = edgesAt(points, land.x);
    // On a small piece of land the sign stands at the far edge, or it would hide the land.
    const smallLand = edges !== null && (edges.bottom - edges.top) * photo.height < 160;
    const stands = smallLand ? edges.top * photo.height + spacing[2] : land.y * photo.height;
    const foot = Math.min(height - spacing[4], Math.max(photo.top + stands, wordsEnd + spacing[16]));
    const across = Math.min(width - spacing[24], Math.max(spacing[24], photo.left + land.x * photo.width));
    return (
        <View className="overflow-hidden bg-soft" style={{ width, height }}>
            <View className="absolute" style={{ left: photo.left, top: photo.top }}>
                <StoredPhoto path={aerial.path} label={t("listing.aerial")} width={photo.width} height={photo.height} />
                <Animated.View style={{ position: "absolute" }} pointerEvents="none" entering={small ? undefined : FadeIn.delay(motion.normal).duration(motion.slow)}>
                    <Outline points={points} width={photo.width} height={photo.height} small={small} dim={dim} />
                </Animated.View>
            </View>
            {words ? (
                <>
                    <View className="items-center gap-2 px-5 pt-6" onLayout={({ nativeEvent: { layout } }) => setWordsEnd(layout.y + layout.height)}>
                        {words.underOffer ? (
                            <View className="items-center">
                                <Pill>{t("listingStatus.under_offer")}</Pill>
                            </View>
                        ) : null}
                        <Place name={words.place} />
                    </View>
                    <View className="absolute w-60 items-center" style={{ left: across - SIGN / 2, bottom: height - foot }}>
                        <PriceSign price={words.price} />
                    </View>
                </>
            ) : null}
        </View>
    );
}

/** "Kira, Wakiso" on two lines: the place first, then what is around it. */
function Place({ name }: { name: string }) {
    const [first = name, ...rest] = name.split(",").map((part) => part.trim());
    return (
        <View>
            <Text className="text-center text-3xl font-sans-bold text-on-dark">{first}</Text>
            {rest.length > 0 ? <Text className="text-center text-xl font-sans text-on-dark">{rest.join(", ")}</Text> : null}
        </View>
    );
}

const SIGN = 240;

/** A sign standing in the ground. Not a map pin: it marks a price, not a place. */
function PriceSign({ price }: { price: number }) {
    const [unit, amount] = formatUgxShort(price).split(" ");
    return (
        <>
            <View className="rounded-control bg-surface px-4 py-2">
                <Text className="text-xl font-sans text-foreground">
                    {unit} <Text className="font-sans-bold">{amount}</Text>
                </Text>
            </View>
            <Svg width={20} height={10}>
                <Path d="M0 0H20L10 10Z" fill={colors.surface} />
            </Svg>
        </>
    );
}
