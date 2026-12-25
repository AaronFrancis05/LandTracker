import { useWindowDimensions, View } from "react-native";
import WebView from "react-native-webview";

import { mapHtml, type MapArea } from "@/lib/map/html";

export interface AreaMapProps {
    areas: readonly MapArea[];
    label: string;
    /** A small map inside a page. It zooms, but a finger that slides over it moves the page and not the map. */
    height?: number;
    onOpen?(id: string): void;
}

export function AreaMap({ areas, label, height, onOpen }: AreaMapProps) {
    // Half the screen at most, so there is always somewhere to scroll the page from.
    const { height: screen } = useWindowDimensions();
    return (
        <View className="overflow-hidden rounded-panel border border-border" style={{ height: height ?? Math.min(420, screen / 2) }} accessibilityLabel={label}>
            <WebView
                // OpenStreetMap asks apps to say who they are.
                source={{ html: mapHtml(areas, { moves: !height }), baseUrl: "https://landtracker.app" }}
                originWhitelist={["https://*", "about:*"]}
                onShouldStartLoadWithRequest={(request) => !request.navigationType || request.navigationType === "other"}
                onMessage={(event) => onOpen?.(event.nativeEvent.data)}
            />
        </View>
    );
}
