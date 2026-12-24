import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/ui";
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
    return url ? (
        // The link changes every hour but the photo does not, so it is kept under its path.
        <Image source={{ uri: url, cacheKey: path }} style={{ width, height }} contentFit="cover" accessibilityLabel={label} />
    ) : (
        <View className="items-center justify-center bg-primary-soft" style={{ width, height }}>
            <Icon name="image-outline" color="control" />
        </View>
    );
}
