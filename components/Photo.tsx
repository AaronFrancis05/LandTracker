import { Image } from "expo-image";

/**
 * Pictures that set the scene: made for Ttaka, not photos of land for sale.
 * A listing or a land file only ever shows photos taken by the people in it, never one of these.
 */
const photos = {
    plot: require("../assets/photos/plot.webp"),
    farm: require("../assets/photos/farm.webp"),
    survey: require("../assets/photos/survey.webp"),
    road: require("../assets/photos/road.webp"),
    mark: require("../assets/photos/mark.webp"),
} as const;

export type PhotoName = keyof typeof photos;

/** The words beside it say everything, so screen readers skip it. */
export const Photo = ({ name, height, width = "100%" }: { name: PhotoName; height: number; width?: number | "100%" }) => (
    <Image source={photos[name]} style={{ width, height }} contentFit="cover" alt="" accessible={false} aria-hidden />
);
