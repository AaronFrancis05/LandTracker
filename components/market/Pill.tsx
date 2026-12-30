import { Text, View } from "react-native";

/** Two or three words that can be read on a photo and on the page. Never says that land was approved or checked. */
export const Pill = ({ children }: { children: string }) => (
    <View className="self-start rounded-control bg-foreground px-3 py-1">
        <Text className="text-sm font-medium text-on-primary">{children}</Text>
    </View>
);
