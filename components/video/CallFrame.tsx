import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { PermissionsAndroid, Platform, StyleSheet } from "react-native";
import WebView from "react-native-webview";

import { colors } from "@/constants/theme";
import { callHtml } from "@/lib/video/html";
import { readCall } from "@/lib/video/messages";
import type { CallMay, CallSide, FromCall, IceServer, ToCall } from "@/lib/video/types";

export interface CallHandle {
    send(order: ToCall): void;
}
export interface CallFrameProps {
    side: CallSide;
    iceServers: readonly IceServer[];
    label: string;
    onMessage(message: FromCall): void;
    ref: Ref<CallHandle>;
}

/**
 * On Android the app asks for the camera and the microphone itself, before the call opens.
 * The web page part never hears back when somebody closes that question without an answer.
 */
async function askFor(side: CallSide): Promise<CallMay> {
    if (Platform.OS !== "android") return { camera: true, mic: true };
    const { CAMERA, RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;
    try {
        const answers = await PermissionsAndroid.requestMultiple(side === "helper" ? [CAMERA, RECORD_AUDIO] : [RECORD_AUDIO]);
        return { camera: answers[CAMERA] === "granted", mic: answers[RECORD_AUDIO] === "granted" };
    } catch {
        return { camera: false, mic: false };
    }
}

/** The phone's own web page part can hold a call, so the app needs no extra one for it. */
export function CallFrame({ side, iceServers, label, onMessage, ref }: CallFrameProps) {
    const page = useRef<WebView<object>>(null);
    const [may, setMay] = useState<CallMay | null>(null);
    useEffect(() => {
        let gone = false;
        void askFor(side).then((answer) => gone || setMay(answer));
        return () => {
            gone = true;
        };
    }, [side]);
    useImperativeHandle(ref, () => ({ send: (order) => page.current?.injectJavaScript(`window.ttaka && window.ttaka(${JSON.stringify(order).replace(/</g, "\\u003c")}); true;`) }), []);
    // The camera works only on a page with a safe address. Nothing is read from there.
    const source = useMemo(() => (may ? { html: callHtml(side, iceServers, may), baseUrl: "https://landtracker.app" } : null), [side, iceServers, may]);
    if (!source) return null;
    return (
        <WebView
            ref={page}
            accessibilityLabel={label}
            source={source}
            style={styles.page}
            originWhitelist={["https://landtracker.app", "about:*"]}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            scrollEnabled={false}
            overScrollMode="never"
            onMessage={(event) => {
                const message = readCall(event.nativeEvent.data);
                if (message) onMessage(message);
            }}
        />
    );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: colors.shade } });
