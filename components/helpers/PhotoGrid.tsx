import { Children, type ReactNode } from "react";
import { View } from "react-native";

/** Two photos beside each other. */
export const PhotoGrid = ({ children }: { children: ReactNode }) => (
    <View className="flex-row flex-wrap gap-2.5">
        {Children.toArray(children).map((child, index) => (
            <View key={index} className="min-w-[140px] flex-1 basis-[45%] overflow-hidden rounded-photo">
                {child}
            </View>
        ))}
    </View>
);
