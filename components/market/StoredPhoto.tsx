import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/ui";
import { motion } from "@/constants/theme";
import { signedUrl } from "@/lib/market/api";

interface Props {
    path: string;
    label: string;
    height?: number;
    width?: number | "100%";
}

export function StoredPhoto({ path, label, height = 200, width = "100%" }: Props) {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        let current = true;
        signedUrl("listing-photos", path).then(
            (link) => current && setUrl(link),
            () => undefined,
        );
        return () => {
            current = false;
        };
    }, [path]);
    return (
        <View className="items-center justify-center bg-soft" style={{ width, height }}>
            {/* Stays when there is no internet or the photo does not open. */}
            <Icon name="image" color="control" />
            {url ? (
                // The link changes every hour but the photo does not, so it is kept under its path.
                <Image
                    source={{ uri: url, cacheKey: path }}
                    style={{ position: "absolute", width: "100%", height: "100%" }}
                    contentFit="cover"
                    transition={motion.normal}
                    accessibilityLabel={label}
                />
            ) : null}
        </View>
    );
}
