import { Image, type ImageContentPosition } from "expo-image";

/**
 * Pictures that set the scene: made for Ttaka, not photos of land for sale.
 * A listing or a land file only ever shows photos taken by the people in it, never one of these.
 */
const photos = {
    welcome: require("../assets/photos/welcome.jpg"),
    grass: require("../assets/photos/grass.jpg"),
    panel: require("../assets/photos/panel.jpg"),
    gate: require("../assets/photos/evid.jpg"),
    survey: require("../assets/photos/survey.jpg"),
    road: require("../assets/photos/road.jpg"),
    banana: require("../assets/photos/banana.jpg"),
    learn: require("../assets/photos/learn.jpg"),
} as const;

export type PhotoName = keyof typeof photos;

/** The words beside it say everything, so screen readers skip it. */
export const Photo = ({ name, height, width = "100%", round = 0, at = "center" }: { name: PhotoName; height: number; width?: number | "100%"; round?: number; /** Which part of it stays in view. */ at?: ImageContentPosition }) => (
    <Image source={photos[name]} style={{ width, height, borderRadius: round }} contentFit="cover" contentPosition={at} alt="" accessible={false} aria-hidden />
);
