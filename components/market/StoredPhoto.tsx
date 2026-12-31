import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/ui";
import { motion } from "@/constants/theme";
import { signedUrl, type Bucket } from "@/lib/market/api";

interface Props {
    path: string;
    label: string;
    height?: number;
    width?: number | "100%";
    bucket?: Bucket;
}

export function StoredPhoto({ path, label, height = 200, width = "100%", bucket = "listing-photos" }: Props) {
    const [url, setUrl] = useState<string | null>(null);
    const [missing, setMissing] = useState(false);
    useEffect(() => {
        let current = true;
        signedUrl(bucket, path).then(
            (link) => current && setUrl(link),
            () => current && setMissing(true),
        );
        return () => {
            current = false;
        };
    }, [bucket, path]);
    return (
        <View className="items-center justify-center bg-soft" style={{ width, height }}>
            {/* Grey while the photo is on its way. The sign comes only when there is no internet or the photo does not open. */}
            {missing ? <Icon name="image" color="control" size={Math.min(28, height * 0.4)} /> : null}
            {url ? (
                // The link changes every hour but the photo does not, so it is kept under its path.
                <Image
                    source={{ uri: url, cacheKey: path }}
                    style={{ position: "absolute", width: "100%", height: "100%" }}
                    contentFit="cover"
                    transition={motion.normal}
                    onError={() => setMissing(true)}
                    accessibilityLabel={label}
                />
            ) : null}
        </View>
    );
}
