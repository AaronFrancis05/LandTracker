import { router, usePathname, type Href } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";

import { useApp } from "./AppProvider";

/** Where the phone keeps it. Making an account can take the person out of the app, to read the code in their email. */
const KEPT = "waitingLink";

let waiting: Href | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => waiting;

/** A link that somebody sent was opened. It waits here until the person is signed in. */
export function keepLink(page: Href | null) {
    waiting = page;
    listeners.forEach((listener) => listener());
}

/** Opens the page of the link as soon as there is an account that agreed to the consent text. */
export function useWaitingLink() {
    const { store, user, hasConsent } = useApp();
    const link = useSyncExternalStore(subscribe, read, read);
    const pathname = usePathname();
    const ready = Boolean(user) && hasConsent && pathname !== "/consent";
    useEffect(() => {
        if (link && !ready) return void store.setMeta(KEPT, link);
        const page = link ?? store.meta<Href>(KEPT);
        if (!ready || !page) return;
        keepLink(null);
        if (store.meta(KEPT)) void store.setMeta(KEPT, null);
        router.push(page);
    }, [link, ready, store]);
}

/** For the first page: somebody came with a link, so it says why an account is needed. */
export function useLinkWaits(): boolean {
    const { store } = useApp();
    const link = useSyncExternalStore(subscribe, read, read);
    return Boolean(link ?? store.meta(KEPT));
}
