export type CallSide = "owner" | "helper";
/** What the person allowed on this phone. */
export interface CallMay {
    camera: boolean;
    mic: boolean;
}
export interface IceServer {
    urls: string | string[];
    username?: string;
    credential?: string;
}
/** What one side leaves for the other. */
export interface CallWords {
    session: string;
    to: string | null;
    sdp: string | null;
}
/** `failed` is one try that did not work. The page tries again by itself. */
export type CallState = "waiting" | "joining" | "live" | "lost" | "failed";

/** What the two sides say to each other during the call. */
export type Said = { ask: "photo" | "place" } | { photo: "kept" | "failed" } | { place: { latitude: number; longitude: number } | null };

/** From the page with the picture to the app. */
export type FromCall =
    | ({ is: "self" } & CallWords)
    | { is: "state"; state: CallState }
    | { is: "no_camera" | "no_mic" }
    | { is: "photo"; data: string | null }
    | { is: "heard"; words: Said };

/** From the app to the page with the picture. */
export type ToCall = { do: "other"; other: CallWords | null } | { do: "mute"; on: boolean } | { do: "turn" | "end" } | { do: "say"; words: Said };
