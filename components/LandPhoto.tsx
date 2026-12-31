import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { PageLines } from "@/components/PageLines";
import { Icon } from "@/components/ui";
import { motion } from "@/constants/theme";
import { documentUrl } from "@/lib/remote";
import { useStore } from "@/lib/session/AppProvider";
import type { LandDocument } from "@/lib/store/types";

/** A photo of the land itself. Papers are left out, and so is anything added to the check of an ID. */
export function landPhoto(documents: LandDocument[]): LandDocument | null {
    const photos = documents.filter((one) => one.kind === "site_photo" && one.mime_type.startsWith("image/"));
    return photos.find((one) => one.captured_in_app) ?? photos[0] ?? null;
}

/** Links to photos that are only online work for an hour, so each is asked for once. */
const links = new Map<string, { url: Promise<string>; until: number }>();
function linkTo(path: string): Promise<string> {
    const known = links.get(path);
    if (known && known.until > Date.now()) return known.url;
    const url = documentUrl(path);
    links.set(path, { url, until: Date.now() + 50 * 60_000 });
    url.catch(() => links.delete(path));
    return url;
}

/** A photo or paper that someone added, from this phone or from online. */
export function DocumentPhoto({ document, label }: { document: LandDocument; label?: string }) {
    const local = document.local_uri ?? null;
    const [found, setFound] = useState<string | null>(null);
    const [lost, setLost] = useState(false);
    const url = local && !lost ? local : found;
    useEffect(() => {
        if (local && !lost) return;
        let current = true;
        linkTo(document.storage_path).then(
            (link) => current && setFound(link),
            () => undefined,
        );
        return () => {
            current = false;
        };
    }, [local, lost, document.storage_path]);
    return url ? (
        <Image
            source={{ uri: url, ...(url !== local && { cacheKey: document.storage_path }) }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            transition={motion.normal}
            onError={() => setLost(true)}
            accessibilityLabel={label}
            alt={label ?? ""}
            accessible={Boolean(label)}
        />
    ) : null;
}

/** The land of one file. Without a photo of it there are only soft height lines, never a picture of other land. */
export function LandPhoto({ fileId, height, width = "100%" }: { fileId: string; height: number; width?: number | "100%" }) {
    const photo = landPhoto(useStore().documents(fileId));
    return (
        <View className="items-center justify-center overflow-hidden bg-sage" style={{ width, height }}>
            {photo ? (
                <DocumentPhoto document={photo} />
            ) : (
                <>
                    <PageLines look="page" />
                    <Icon name="map" color="primary" size={Math.min(44, height * 0.36)} line={1.7} />
                </>
            )}
        </View>
    );
}
