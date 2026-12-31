import { useEffect, useImperativeHandle, useMemo, useRef } from "react";

import { callHtml } from "@/lib/video/html";
import { readCall } from "@/lib/video/messages";

import type { CallFrameProps } from "./CallFrame";

export type { CallHandle } from "./CallFrame";

export function CallFrame({ side, iceServers, label, onMessage, ref }: CallFrameProps) {
    const page = useRef<HTMLIFrameElement>(null);
    const html = useMemo(() => callHtml(side, iceServers, { camera: true, mic: true }), [side, iceServers]);
    useImperativeHandle(ref, () => ({ send: (order) => page.current?.contentWindow?.postMessage({ ttakaCall: order }, "*") }), []);
    useEffect(() => {
        const listen = (event: MessageEvent<{ ttakaCall?: unknown } | null>) => {
            if (event.source !== page.current?.contentWindow) return;
            const message = readCall(event.data?.ttakaCall);
            if (message) onMessage(message);
        };
        window.addEventListener("message", listen);
        return () => window.removeEventListener("message", listen);
    }, [onMessage]);
    return <iframe ref={page} title={label} srcDoc={html} allow="camera; microphone; autoplay" style={{ border: 0, width: "100%", height: "100%" }} />;
}
