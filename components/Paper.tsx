import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { EASE_OUT } from "@/components/motion";
import { BigSign } from "@/components/ui";
import { motion, paperColors } from "@/constants/theme";

/** Where each piece comes to rest around the circle, from the middle of the page. */
const PIECES = [
    { x: -102, y: 16, w: 9, h: 13, turn: -30, color: paperColors[0] },
    { x: -120, y: 66, w: 13, h: 18, turn: -42, color: paperColors[1] },
    { x: -146, y: 40, w: 9, h: 12, turn: 30, color: paperColors[2] },
    { x: -138, y: 112, w: 9, h: 12, turn: 24, color: paperColors[3] },
    { x: 74, y: 12, w: 9, h: 13, turn: 32, color: paperColors[0] },
    { x: 102, y: 44, w: 10, h: 18, turn: 44, color: paperColors[4] },
    { x: 126, y: 92, w: 9, h: 12, turn: -32, color: paperColors[2] },
    { x: 92, y: 124, w: 9, h: 14, turn: -28, color: paperColors[0] },
] as const;

function Piece({ piece: { x, y, w, h, turn, color }, index, falls }: { piece: (typeof PIECES)[number]; index: number; falls: boolean }) {
    const way = useSharedValue(falls ? 0 : 1);
    useEffect(() => {
        if (falls) way.set(withDelay(index * 40, withTiming(1, { duration: motion.paper, easing: EASE_OUT })));
    }, [falls, index, way]);
    const style = useAnimatedStyle(() => ({
        opacity: interpolate(way.get(), [0, 0.2, 1], [0, 1, 1]),
        transform: [{ translateY: (1 - way.get()) * -110 }, { rotate: `${turn + (1 - way.get()) * 160}deg` }],
    }));
    return <Animated.View style={[styles.piece, { marginLeft: x, top: y, width: w, height: h, backgroundColor: color }, style]} />;
}

/** For the day the last check is answered: the work is finished. It says nothing about whether the land is good. */
export function Finished({ first }: { /** Only then the paper falls. After that it lies still. */ first: boolean }) {
    const still = useReducedMotion();
    const falls = first && !still;
    return (
        <View className="h-[140px] items-center pt-7" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            {PIECES.map((piece, index) => (
                <Piece key={index} piece={piece} index={index} falls={falls} />
            ))}
            <BigSign icon="check" />
        </View>
    );
}

const styles = StyleSheet.create({ piece: { position: "absolute", left: "50%", borderRadius: 3 } });
