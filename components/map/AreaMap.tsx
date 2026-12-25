import { View } from "react-native";
import WebView from "react-native-webview";

import { mapHtml, type MapArea } from "@/lib/map/html";

export interface AreaMapProps {
    areas: readonly MapArea[];
    label: string;
    height?: number;
    onOpen?(id: string): void;
}

export function AreaMap({ areas, label, height = 420, onOpen }: AreaMapProps) {
    return (
        <View className="overflow-hidden rounded-panel border border-border" style={{ height }} accessibilityLabel={label}>
            <WebView
                // OpenStreetMap asks apps to say who they are.
                source={{ html: mapHtml(areas), baseUrl: "https://landtracker.app" }}
                originWhitelist={["https://*", "about:*"]}
                onShouldStartLoadWithRequest={(request) => !request.navigationType || request.navigationType === "other"}
                onMessage={(event) => onOpen?.(event.nativeEvent.data)}
            />
        </View>
    );
}
