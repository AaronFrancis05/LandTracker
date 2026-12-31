import { Image } from "expo-image";
import { Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { Icon } from "@/components/ui";
import { motion } from "@/constants/theme";
import { myPhoto } from "@/lib/account";
import { useStore } from "@/lib/session/AppProvider";

const initialsOf = (name: string) => {
    const words = name.trim().split(/\s+/);
    return [words[0], words.length > 1 ? words.at(-1) : undefined].map((word) => [...(word ?? "")][0] ?? "").join("").toUpperCase();
};

/** The first letters of someone, in a soft circle. The name is always beside it, so screen readers skip it. */
export const Initials = ({ name, size }: { name: string; size: number }) => (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="items-center justify-center rounded-full bg-sage" style={{ width: size, height: size }}>
        <Text allowFontScaling={false} className="font-bold text-foreground" style={{ fontSize: size * 0.36, lineHeight: size * 0.46 }}>
            {initialsOf(name)}
        </Text>
    </View>
);

/** The picture of the person who is signed in. Without one, their first letters, and without a name a plain sign. */
export function Avatar({ name, size }: { name: string | null; size: number }) {
    const photo = myPhoto(useStore());
    const still = useReducedMotion();
    if (!photo && name) return <Initials name={name} size={size} />;
    return (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="items-center justify-center overflow-hidden rounded-full bg-sage" style={{ width: size, height: size }}>
            {photo ? <Image source={{ uri: photo }} style={{ width: size, height: size }} contentFit="cover" transition={still ? 0 : motion.normal} alt="" /> : <Icon name="user" color="primary" size={size * 0.44} />}
        </View>
    );
}
