import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import type { TaskKey } from "@/lib/helpers/api";
import { callStep, iceServers, leaveCall } from "@/lib/video/api";
import type { CallState, CallWords, FromCall, IceServer, Said } from "@/lib/video/types";

import type { CallHandle } from "./CallFrame";

/** While they look for each other, and while they see each other. The second is only to notice that the owner took video away. */
const LOOK_MS = 2000;
const LIVE_MS = 8000;
/** After this many tries that failed, say why it may be. */
const TRIES = 2;

interface Heard {
    onSaid(words: Said): void;
    onPhoto?(data: string | null): void;
}

/** Brings the two sides together and keeps them together. The picture itself is in CallFrame. */
export function useCall(frame: RefObject<CallHandle | null>, token: string | null, taskId: string | null, { onSaid, onPhoto }: Heard) {
    const [servers, setServers] = useState<IceServer[] | null>(null);
    const [state, setState] = useState<CallState>("waiting");
    const [failures, setFailures] = useState(0);
    const [over, setOver] = useState(false);
    const [blocked, setBlocked] = useState<{ camera: boolean; mic: boolean }>({ camera: false, mic: false });
    const [turn, setTurn] = useState(0);
    const mine = useRef<{ words: CallWords; sent: boolean } | null>(null);
    const wake = useRef<() => void>(() => undefined);
    const live = state === "live";

    useEffect(() => {
        const key: TaskKey = token ? { token } : { taskId: taskId ?? "" };
        let gone = false;
        void iceServers(key).then((found) => gone || setServers(found));
        return () => {
            gone = true;
            // When it does not get through, the server forgets this side after a few seconds.
            void leaveCall(key).catch(() => undefined);
        };
    }, [token, taskId]);

    useEffect(() => {
        if (over) return;
        const key: TaskKey = token ? { token } : { taskId: taskId ?? "" };
        let stopped = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let running = false;
        const step = async () => {
            const now = mine.current;
            if (running || !now) return;
            running = true;
            clearTimeout(timer);
            try {
                const answer = await callStep(key, now.sent ? { ...now.words, to: null, sdp: null } : now.words);
                if (stopped) return;
                now.sent = true;
                if (answer) frame.current?.send({ do: "other", other: answer.other });
                else {
                    frame.current?.send({ do: "end" });
                    setOver(true);
                }
            } catch {
                // No internet for a moment. The call itself may still work, so it only asks again.
            } finally {
                running = false;
                // Something new to say came while it was asking.
                if (!stopped) timer = setTimeout(() => void step(), mine.current && !mine.current.sent ? 0 : live ? LIVE_MS : LOOK_MS);
            }
        };
        wake.current = () => void step();
        void step();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [frame, token, taskId, live, over]);

    const onMessage = useCallback(
        (message: FromCall) => {
            switch (message.is) {
                case "self":
                    mine.current = { words: { session: message.session, to: message.to, sdp: message.sdp }, sent: false };
                    return wake.current();
                case "state":
                    if (message.state === "failed") return setFailures((count) => count + 1);
                    if (message.state === "live") setFailures(0);
                    return setState(message.state);
                case "no_camera":
                    return setBlocked((before) => ({ ...before, camera: true }));
                case "no_mic":
                    return setBlocked((before) => ({ ...before, mic: true }));
                case "photo":
                    return onPhoto?.(message.data);
                case "heard":
                    return onSaid(message.words);
            }
        },
        [onSaid, onPhoto],
    );
    /** After the person allowed the camera. */
    const again = () => {
        setBlocked({ camera: false, mic: false });
        setTurn((count) => count + 1);
    };
    return { servers, state, over, blocked, hard: failures >= TRIES, turn, onMessage, again };
}
