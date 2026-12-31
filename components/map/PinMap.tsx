import { useState } from "react";
import { StyleSheet } from "react-native";
import WebView from "react-native-webview";

import { PinFrame } from "@/components/map/PinFrame";
import { colors } from "@/constants/theme";
import { pinHtml, readPin, type Place } from "@/lib/map/html";

export interface PinMapProps {
    label: string;
    height: number;
    place: Place | null;
    /** Goes up when the place came from the phone and not from moving this map. Then the map goes there. */
    turn: number;
    onMove(place: Place): void;
}

/** A map that is moved under a pin. A finger on it moves the map and not the page. */
export function PinMap(props: PinMapProps) {
    return (
        <PinFrame label={props.label} height={props.height} drop={props.turn}>
            <Moving key={props.turn} {...props} />
        </PinFrame>
    );
}

function Moving({ place, onMove }: PinMapProps) {
    const [html] = useState(() => pinHtml(place));
    return (
        <WebView
            source={{ html, baseUrl: "https://landtracker.app" }}
            textZoom={100}
            style={styles.map}
            nestedScrollEnabled
            originWhitelist={["https://*", "about:*"]}
            onShouldStartLoadWithRequest={(request) => !request.navigationType || request.navigationType === "other"}
            onMessage={({ nativeEvent }) => {
                const moved = readPin(nativeEvent.data);
                if (moved) onMove(moved);
            }}
        />
    );
}

// The ground of the map, so it is never white before it has loaded.
const styles = StyleSheet.create({ map: { backgroundColor: colors.soft } });
