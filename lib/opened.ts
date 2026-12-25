import { useSyncExternalStore } from "react";

let opened = false;
const listeners = new Set<() => void>();

/** Called when the opening screen is gone. */
export function setOpened() {
    opened = true;
    listeners.forEach((listener) => listener());
}

/** False while the opening screen covers the app, so nothing plays where nobody can see it. */
export const useOpened = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => opened,
        () => true,
    );
