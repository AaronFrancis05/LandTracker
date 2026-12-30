import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

/** Without internet, renewing the sign-in can take a minute to fail. Say so after 10 seconds. A late answer is still shown. */
const PATIENCE_MS = 10_000;

/** Reads something online when a screen opens or is returned to. Keeps the last answer while it reads again. */
export function useLoad<T>(read: () => Promise<T>, everyMs?: number) {
    const [data, setData] = useState<T | undefined>(undefined);
    const [failed, setFailed] = useState(false);
    const latest = useRef(0);
    const tooSlow = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const reload = useCallback(async () => {
        const turn = ++latest.current;
        // One wait for all tries, so that reading again does not start the wait again.
        tooSlow.current ??= setTimeout(() => setFailed(true), PATIENCE_MS);
        const answered = () => {
            clearTimeout(tooSlow.current);
            tooSlow.current = undefined;
        };
        try {
            const next = await read();
            if (turn !== latest.current) return;
            answered();
            setData(() => next);
            setFailed(false);
        } catch {
            if (turn !== latest.current) return;
            answered();
            setFailed(true);
        }
    }, [read]);
    // Somebody pressed "Try again": the page shows at once that it is loading, and waits from the start.
    const retry = useCallback(() => {
        clearTimeout(tooSlow.current);
        tooSlow.current = undefined;
        setFailed(false);
        void reload();
    }, [reload]);
    useFocusEffect(
        useCallback(() => {
            void reload();
            const timer = everyMs ? setInterval(reload, everyMs) : undefined;
            return () => {
                clearInterval(timer);
                clearTimeout(tooSlow.current);
                tooSlow.current = undefined;
                latest.current++;
            };
        }, [reload, everyMs]),
    );
    return { data, failed, reload, retry };
}
