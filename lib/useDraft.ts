import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { useApp } from "@/lib/session/AppProvider";
import { DRAFT } from "@/lib/store/landStore";

interface Kept<T> {
    base: string;
    value: T;
}

const SAVE_AFTER_MS = 400;

/**
 * What someone typed and did not save yet. It is written on this phone while they type, so a call, an empty battery
 * or Android closing the app does not lose it. It is never sent anywhere, and signing out removes it.
 * Never use it for passwords, codes or an ID.
 *
 * `base` says what the form started from. When that has changed since, the old text no longer fits and is left out.
 */
export function useDraft<T>(name: string, start: () => T, base = "") {
    const { store } = useApp();
    const [kept] = useState(() => {
        const found = store.meta<Kept<T>>(DRAFT + name);
        return found?.base === base ? found : undefined;
    });
    const [first, setFirst] = useState(start);
    const [value, setValue] = useState<T>(kept ? kept.value : first);
    const [restored, setRestored] = useState(Boolean(kept));

    const latest = useRef({ value, first, base });
    useEffect(() => {
        latest.current = { value, first, base };
    });
    const typed = useRef(false);

    const change = useCallback((next: (current: T) => T) => {
        typed.current = true;
        setValue(next);
    }, []);

    const keep = useCallback(() => {
        // Nothing is written for someone who has just signed out.
        if (!typed.current || !store.meta("user")) return;
        typed.current = false;
        const now = latest.current;
        const same = JSON.stringify(now.value) === JSON.stringify(now.first);
        void store.setMeta(DRAFT + name, same ? null : { base: now.base, value: now.value });
    }, [store, name]);

    useEffect(() => {
        const timer = setTimeout(keep, SAVE_AFTER_MS);
        return () => clearTimeout(timer);
    }, [value, keep]);

    // Android may stop the app at any time once it is out of view, for example while the camera is open.
    useEffect(() => {
        const app = AppState.addEventListener("change", (state) => state !== "active" && keep());
        return () => {
            app.remove();
            keep();
        };
    }, [keep]);

    /** After the form is saved. */
    const clear = useCallback(async () => {
        typed.current = false;
        setRestored(false);
        if (store.meta(DRAFT + name) !== undefined) await store.setMeta(DRAFT + name, null);
    }, [store, name]);

    const startAgain = () => {
        const fresh = start();
        setFirst(fresh);
        setValue(fresh);
        void clear();
    };

    return { value, change, restored, clear, startAgain };
}
