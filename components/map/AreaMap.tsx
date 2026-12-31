import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import WebView from "react-native-webview";

import { colors } from "@/constants/theme";
import { mapHtml, type MapArea } from "@/lib/map/html";

export interface AreaMapProps {
    areas: readonly MapArea[];
    label: string;
    /** A small map inside a page. It zooms, but a finger that slides over it moves the page and not the map. */
    height?: number;
    /** The whole page. What lies over the map at the top and at the bottom, so nothing is hidden under it. */
    over?: { top: number; bottom: number };
    /** The price that is chosen when the map opens. */
    chosen?: string;
    onOpen?(id: string): void;
}

export function AreaMap({ areas, label, height, over, chosen, onOpen }: AreaMapProps) {
    // Half the screen at most, so there is always somewhere to scroll the page from.
    const { height: screen } = useWindowDimensions();
    // The same map stays when only the page around it changes.
    const html = mapHtml(areas, { moves: !height, chosen, ...over });
    const source = useMemo(() => ({ html, baseUrl: "https://landtracker.app" }), [html]);
    return (
        <View className={over ? "flex-1" : "overflow-hidden rounded-panel bg-soft"} style={over ? undefined : { height: height ?? Math.min(420, screen / 2) }} accessibilityLabel={label}>
            <WebView
                // OpenStreetMap asks apps to say who they are.
                source={source}
                // Large text on the phone would push the signs out of the small buttons on the map.
                textZoom={100}
                style={styles.map}
                originWhitelist={["https://*", "about:*"]}
                onShouldStartLoadWithRequest={(request) => !request.navigationType || request.navigationType === "other"}
                onMessage={(event) => onOpen?.(event.nativeEvent.data)}
            />
        </View>
    );
}

// The ground of the map, so it is never white before it has loaded.
const styles = StyleSheet.create({ map: { backgroundColor: colors.soft } });
