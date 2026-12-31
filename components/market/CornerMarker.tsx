import { clsx } from "clsx";
import { Image } from "expo-image";
import { useState } from "react";
import { Text, View, type GestureResponderEvent } from "react-native";

import { Outline } from "@/components/market/AerialPhoto";
import { t } from "@/i18n";
import { MAX_CORNERS, type Point } from "@/lib/market/outline";

/** How near a finger must be to take hold of a corner that is already there. */
const REACH = 28;

interface Props {
    uri: string;
    /** The size on the screen. */
    width: number;
    height: number;
    corners: Point[];
    onChange(corners: Point[]): void;
}

/** Tap a corner of the land to mark it. Press a marked corner and slide to move it. */
export function CornerMarker({ uri, width, height, corners, onChange }: Props) {
    const [held, setHeld] = useState<number | null>(null);
    const at = ({ nativeEvent }: GestureResponderEvent): Point => ({
        x: Math.min(1, Math.max(0, nativeEvent.locationX / width)),
        y: Math.min(1, Math.max(0, nativeEvent.locationY / height)),
    });
    const press = (event: GestureResponderEvent) => {
        const point = at(event);
        const far = corners.map((corner) => Math.hypot((corner.x - point.x) * width, (corner.y - point.y) * height));
        const nearest = far.indexOf(Math.min(...far));
        if (nearest >= 0 && (far[nearest] ?? REACH) < REACH) return setHeld(nearest);
        if (corners.length >= MAX_CORNERS) return;
        setHeld(corners.length);
        onChange([...corners, point]);
    };
    const slide = (event: GestureResponderEvent) => {
        if (held === null) return;
        const point = at(event);
        onChange(corners.map((corner, index) => (index === held ? point : corner)));
    };
    return (
        <View
            className="rounded-photo bg-soft web:touch-none"
            style={{ width, height }}
            accessible
            accessibilityLabel={t("aerial.marker", { count: corners.length })}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={press}
            onResponderMove={slide}
            onResponderRelease={() => setHeld(null)}
            onResponderTerminate={() => setHeld(null)}
        >
            {/* Nothing in here takes the touch, so every touch is measured from the corner of the photo. */}
            <View pointerEvents="none" className="absolute" style={{ width, height }}>
                <View className="overflow-hidden rounded-photo">
                    <Image source={{ uri }} style={{ width, height }} contentFit="cover" />
                </View>
                <View className="absolute">
                    <Outline dim={false} points={corners} width={width} height={height} />
                </View>
                {corners.map((corner, index) => (
                    <View
                        key={index}
                        className={clsx("absolute h-8 w-8 items-center justify-center rounded-full border-[3px]", held === index ? "border-paper bg-primary" : "border-primary bg-paper")}
                        style={{ left: corner.x * width - 16, top: corner.y * height - 16, transform: [{ scale: held === index ? 1.25 : 1 }] }}
                    >
                        <Text allowFontScaling={false} className={clsx("text-xs font-bold", held === index ? "text-on-primary" : "text-primary")}>
                            {index + 1}
                        </Text>
                    </View>
                ))}
            </View>
        </View>
    );
}
