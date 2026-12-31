import { useEffect, useRef, useState } from "react";

import { PinFrame } from "@/components/map/PinFrame";
import { pinHtml, readPin } from "@/lib/map/html";

import type { PinMapProps } from "./PinMap";

export function PinMap(props: PinMapProps) {
    return (
        <PinFrame label={props.label} height={props.height} drop={props.turn}>
            <Moving key={props.turn} {...props} />
        </PinFrame>
    );
}

function Moving({ label, place, onMove }: PinMapProps) {
    const frame = useRef<HTMLIFrameElement>(null);
    const [html] = useState(() => pinHtml(place));
    useEffect(() => {
        const listen = (event: MessageEvent<{ ttakaPin?: unknown } | null>) => {
            const moved = event.source === frame.current?.contentWindow ? readPin(event.data?.ttakaPin) : null;
            if (moved) onMove(moved);
        };
        window.addEventListener("message", listen);
        return () => window.removeEventListener("message", listen);
    }, [onMove]);
    return <iframe ref={frame} title={label} srcDoc={html} sandbox="allow-scripts" style={{ border: 0, width: "100%", height: "100%" }} />;
}
