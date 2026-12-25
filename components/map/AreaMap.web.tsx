import { useEffect, useRef } from "react";
import { View } from "react-native";

import { mapHtml } from "@/lib/map/html";

import type { AreaMapProps } from "./AreaMap";

export function AreaMap({ areas, label, height = 420, onOpen }: AreaMapProps) {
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
        <View className="overflow-hidden rounded-panel border border-border" style={{ height }}>
            <iframe ref={frame} title={label} srcDoc={mapHtml(areas)} sandbox="allow-scripts" style={{ border: 0, width: "100%", height: "100%" }} />
        </View>
    );
}
