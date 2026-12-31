import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";

import { t } from "@/i18n";
import { call } from "@/lib/market/api";
import type { LandStore } from "@/lib/store/landStore";

/** iPhone comes with the Apple account. A browser has none. */
export const phoneCanBeTold = Platform.OS === "android";
/** Where this phone keeps its own address for notifications. Empty: they are off. */
export const ADDRESS = "phoneAddress";
const WAIT_MS = 5000;

/** Loaded only when it is needed. The practice app Expo Go has no part for it. */
export const load = () => import("expo-notifications");

async function readAddress(): Promise<string> {
    const N = await load();
    // Android asks for the permission only after there is something to be told about.
    await N.setNotificationChannelAsync("news", { name: t("notify.channelNews"), importance: N.AndroidImportance.DEFAULT });
    await N.setNotificationChannelAsync("calls", { name: t("notify.channelCalls"), importance: N.AndroidImportance.HIGH });
    const allowed = await N.requestPermissionsAsync();
    if (!allowed.granted) throw new Error(t("notify.denied"));
    try {
        return String((await N.getDevicePushTokenAsync()).data);
    } catch {
        // Made without the Firebase file, or a phone without Google Play.
        throw new Error(t("notify.notYet"));
    }
}

export async function rememberThisPhone(store: LandStore) {
    if (isRunningInExpoGo()) throw new Error(t("notify.notYet"));
    await saveAddress(store, await readAddress());
}
export async function saveAddress(store: LandStore, address: string) {
    await call("save_device", { p_token: address, p_platform: Platform.OS });
    await store.setMeta(ADDRESS, address);
}

/** Also before somebody signs out. Without internet the address is thrown away on the phone, so nothing arrives there either. */
export async function forgetThisPhone(store: LandStore) {
    const address = store.meta<string>(ADDRESS);
    if (!address) return;
    const online = call("remove_device", { p_token: address });
    await Promise.race([online, new Promise((_, stop) => setTimeout(stop, WAIT_MS))]).catch(async () => (await load()).unregisterForNotificationsAsync().catch(() => undefined));
    await store.setMeta(ADDRESS, null);
}
