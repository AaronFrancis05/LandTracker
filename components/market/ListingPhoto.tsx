import { useEffect, useState } from "react";
import { View } from "react-native";

import { AerialPhoto } from "@/components/market/AerialPhoto";
import { StoredPhoto } from "@/components/market/StoredPhoto";
import { PageLines } from "@/components/PageLines";
import { Icon } from "@/components/ui";
import { t } from "@/i18n";
import { getListing } from "@/lib/market/api";
import type { ListingCard } from "@/lib/market/types";

type Pictures = Pick<ListingCard, "photo" | "aerial">;
interface Props {
    width: number;
    height: number;
}

/** The first photo of a listing. Without one there are only soft height lines, never a picture of other land. */
export function ListingPhoto({ of: { photo, aerial }, width, height }: Props & { of: Pictures }) {
    if (aerial) return <AerialPhoto small={width < 160} aerial={aerial} width={width} height={height} />;
    if (photo) return <StoredPhoto path={photo} label={t("listing.photo", { number: 1 })} width={width} height={height} />;
    return (
        <View className="items-center justify-center overflow-hidden bg-sage" style={{ width, height }}>
            <PageLines look="page" />
            <Icon name="map" color="primary" size={Math.min(44, height * 0.36)} line={1.7} />
        </View>
    );
}

/** A conversation only knows the number of its listing, so the photo is asked for once and then kept. */
const known = new Map<string, Promise<Pictures>>();
const none: Pictures = { photo: null, aerial: null };
function picturesOf(id: string): Promise<Pictures> {
    const asked = known.get(id);
    if (asked) return asked;
    const answer = getListing(id).then((listing) => (listing ? { photo: listing.photos[0] ?? null, aerial: listing.aerial } : none));
    known.set(id, answer);
    answer.catch(() => known.delete(id));
    return answer;
}

export function PhotoOfListing({ id, ...size }: Props & { id: string }) {
    const [pictures, setPictures] = useState(none);
    useEffect(() => {
        let current = true;
        picturesOf(id).then(
            (next) => current && setPictures(next),
            () => undefined,
        );
        return () => {
            current = false;
        };
    }, [id]);
    return <ListingPhoto of={pictures} {...size} />;
}
