import { useState } from "react";
import { Text, View, type LayoutRectangle } from "react-native";
import { FadeIn } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Pill } from "@/components/market/Pill";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { Enter } from "@/components/motion";
import { LargeText } from "@/components/ui";
import { colors, motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";
import { formatUgxShort } from "@/lib/format";
import { edgesAt, frame, middle, outlinePath, runsThrough, toPoints, type Aerial, type Point } from "@/lib/market/outline";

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
            <Path d={land} fill="none" stroke={colors.onDark} strokeWidth={small ? 2 : 3} strokeDasharray={small ? "5 4" : "13 8"} strokeLinejoin="round" />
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
    // Where the "under offer" label ends, and where the name is. The name is measured while it is on the photo.
    const [labelEnd, setLabelEnd] = useState(0);
    const [name, setName] = useState<LayoutRectangle | null>(null);
    const land = middle(points);
    const edges = edgesAt(points, land.x);
    // On a small piece of land the sign stands at the far edge, or it would hide the land.
    const smallLand = edges !== null && (edges.bottom - edges.top) * photo.height < 160;
    const stands = smallLand ? edges.top * photo.height + spacing[2] : land.y * photo.height;
    // The name goes under the photo when there is no room above the sign, or when the line would run through it.
    const nameFits =
        name === null ||
        (name.y + name.height + spacing[16] <= photo.top + stands &&
            !runsThrough(points, {
                left: (name.x - photo.left) / photo.width,
                top: (name.y - photo.top) / photo.height,
                width: name.width / photo.width,
                height: name.height / photo.height,
            }));
    const foot = Math.min(height - spacing[4], Math.max(photo.top + stands, labelEnd + spacing[16]));
    const across = Math.min(width - spacing[24], Math.max(spacing[24], photo.left + land.x * photo.width));
    return (
        <View>
            <View className="overflow-hidden bg-soft" style={{ width, height }}>
                <View className="absolute" style={{ left: photo.left, top: photo.top }}>
                    <StoredPhoto path={aerial.path} label={t("listing.aerial")} width={photo.width} height={photo.height} />
                    <Enter style={{ position: "absolute" }} pointerEvents="none" entering={small ? undefined : FadeIn.delay(motion.normal).duration(motion.slow)}>
                        <Outline points={points} width={photo.width} height={photo.height} small={small} dim={dim} />
                    </Enter>
                </View>
                {words ? (
                    <>
                        <View className="items-center gap-2 px-5 pt-6">
                            {words.underOffer ? (
                                <View className="items-center" onLayout={({ nativeEvent: { layout } }) => setLabelEnd(layout.y + layout.height)}>
                                    <Pill>{t("listingStatus.under_offer")}</Pill>
                                </View>
                            ) : null}
                            {nameFits ? (
                                <View onLayout={({ nativeEvent: { layout } }) => setName(layout)}>
                                    <Place name={words.place} />
                                </View>
                            ) : null}
                        </View>
                        <View className="absolute w-60 items-center" style={{ left: across - SIGN / 2, bottom: height - foot }}>
                            <PriceSign price={words.price} />
                        </View>
                    </>
                ) : null}
            </View>
            {words && !nameFits ? <Text className="p-4 text-lg font-semibold text-foreground">{words.place}</Text> : null}
        </View>
    );
}

/** "Kira, Wakiso" on two lines: the place first, then what is around it. */
function Place({ name }: { name: string }) {
    const [first = name, ...rest] = name.split(",").map((part) => part.trim());
    return (
        <View>
            <Text className="text-center text-2xl font-semibold text-on-dark">{first}</Text>
            {rest.length > 0 ? <Text className="text-center text-base font-normal text-on-dark">{rest.join(", ")}</Text> : null}
        </View>
    );
}

const SIGN = 240;

/** A sign standing in the ground. Not a map pin: it marks a price, not a place. It grows only a little with large text, or it would hide the land. */
function PriceSign({ price }: { price: number }) {
    const [unit, amount] = formatUgxShort(price).split(" ");
    return (
        <>
            <View className="rounded-control bg-paper px-4 py-2">
                <LargeText size="lg" most={1.2} className="font-normal text-foreground">
                    {unit} <Text allowFontScaling={false} className="font-semibold">{amount}</Text>
                </LargeText>
            </View>
            <Svg width={20} height={10}>
                <Path d="M0 0H20L10 10Z" fill={colors.paper} />
            </Svg>
        </>
    );
}
