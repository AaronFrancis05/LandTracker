import { useEffect, useRef } from "react";
import { useWindowDimensions, View } from "react-native";

import { mapHtml } from "@/lib/map/html";

import type { AreaMapProps } from "./AreaMap";

export function AreaMap({ areas, label, height, over, chosen, onOpen }: AreaMapProps) {
    // Half the screen at most, so there is always somewhere to scroll the page from.
    const { height: screen } = useWindowDimensions();
    const frame = useRef<HTMLIFrameElement>(null);
    useEffect(() => {
        const listen = (event: MessageEvent<{ landtrackerArea?: unknown } | null>) => {
            const id = event.data?.landtrackerArea;
            if (event.source === frame.current?.contentWindow && typeof id === "string") onOpen?.(id);
        };
        window.addEventListener("message", listen);
        return () => window.removeEventListener("message", listen);
    }, [onOpen]);
    return (
        <View className={over ? "flex-1" : "overflow-hidden rounded-panel bg-soft"} style={over ? undefined : { height: height ?? Math.min(420, screen / 2) }}>
            <iframe ref={frame} title={label} srcDoc={mapHtml(areas, { moves: !height, chosen, ...over })} sandbox="allow-scripts" style={{ border: 0, width: "100%", height: "100%" }} />
        </View>
    );
}
