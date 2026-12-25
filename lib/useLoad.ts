import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

/** Reads something online when a screen opens or is returned to. Keeps the last answer while it reads again. */
export function useLoad<T>(read: () => Promise<T>, everyMs?: number) {
    const [data, setData] = useState<T | undefined>(undefined);
    const [failed, setFailed] = useState(false);
    const latest = useRef(0);
    const reload = useCallback(async () => {
        const turn = ++latest.current;
        try {
            const next = await read();
            if (turn !== latest.current) return;
            setData(() => next);
            setFailed(false);
        } catch {
            if (turn === latest.current) setFailed(true);
        }
    }, [read]);
    useFocusEffect(
        useCallback(() => {
            void reload();
            const timer = everyMs ? setInterval(reload, everyMs) : undefined;
            return () => {
                clearInterval(timer);
                latest.current++;
            };
        }, [reload, everyMs]),
    );
    return { data, failed, reload };
}
