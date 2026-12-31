import { AppState, PermissionsAndroid, Platform } from "react-native";

import type { CallMay, CallSide } from "./types";

/**
 * On Android the app asks for the camera and the microphone itself, before the call opens.
 * The web page part never hears back when somebody closes that question without an answer.
 */
export async function askFor(side: CallSide): Promise<CallMay> {
    if (Platform.OS !== "android") return { camera: true, mic: true };
    const { CAMERA, RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;
    const back = whenBack();
    try {
        const asked = PermissionsAndroid.requestMultiple(side === "helper" ? [CAMERA, RECORD_AUDIO] : [RECORD_AUDIO]);
        const answers = await Promise.race([asked, back.promise]);
        if (answers) return { camera: answers[CAMERA] === "granted", mic: answers[RECORD_AUDIO] === "granted" };
        const [camera, mic] = await Promise.all([PermissionsAndroid.check(CAMERA), PermissionsAndroid.check(RECORD_AUDIO)]);
        return { camera, mic };
    } catch {
        return { camera: false, mic: false };
    } finally {
        back.stop();
    }
}

/** How long Android gets to pass the answer on after its question closed. */
const ANSWER_MS = 1500;

/** Ends a moment after the person is back in the app. Android does not always pass the answer on, and then the app looks for itself. */
function whenBack() {
    let stop: () => void = () => undefined;
    const promise = new Promise<null>((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const watch = AppState.addEventListener("change", (now) => {
            clearTimeout(timer);
            if (now === "active") timer = setTimeout(() => resolve(null), ANSWER_MS);
        });
        stop = () => {
            clearTimeout(timer);
            watch.remove();
        };
    });
    return { promise, stop: () => stop() };
}
