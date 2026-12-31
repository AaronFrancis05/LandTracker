import { isRunningInExpoGo } from "expo";
import { router } from "expo-router";
import { useEffect, useState } from "react";

import { useApp } from "@/lib/session/AppProvider";

import { pageFor } from "./kinds";
import { ADDRESS, forgetThisPhone, load, phoneCanBeTold, rememberThisPhone, saveAddress } from "./phone";

/** For a switch. `on` is what this phone knows. */
export function usePhoneNotices() {
    const { store } = useApp();
    const [on, setOn] = useState(() => Boolean(store.meta<string>(ADDRESS)));
    return {
        on,
        set: async (next: boolean) => {
            await (next ? rememberThisPhone(store) : forgetThisPhone(store));
            setOn(next);
        },
    };
}

/** A tap on a notification opens its page. Google gives a phone a new address now and then, so that is looked at too. */
export function useNoticeTaps() {
    const { store, user } = useApp();
    const userId = user?.id;
    useEffect(() => {
        if (!phoneCanBeTold || !userId || isRunningInExpoGo()) return;
        let stop = () => {};
        let gone = false;
        const start = async () => {
            const N = await load();
            if (gone) return;
            N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
            const open = (response: { notification: { request: { content: { data?: unknown } } } }) => {
                N.clearLastNotificationResponse();
                const page = pageFor(response.notification.request.content.data);
                if (page) router.push(page);
            };
            // The tap that started the app came before anybody listened.
            const first = N.getLastNotificationResponse();
            if (first) open(first);
            const taps = N.addNotificationResponseReceivedListener(open);
            stop = () => taps.remove();
            const known = store.meta<string>(ADDRESS);
            if (!known || !(await N.getPermissionsAsync()).granted) return;
            const now = String((await N.getDevicePushTokenAsync()).data);
            if (gone || now === known) return;
            await saveAddress(store, now);
        };
        // Notifications are an extra. The app works the same without them.
        void start().catch(() => undefined);
        return () => {
            gone = true;
            stop();
        };
    }, [store, userId]);
}
