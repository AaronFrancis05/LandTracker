import * as SecureStore from "expo-secure-store";

/** The phone's secure storage limits the size of one value, so the session is kept in pieces. */
const CHUNK = 1800;
const safe = (key: string) => key.replace(/[^\w.-]/g, "_");

async function pieces(key: string): Promise<number> {
    return Number((await SecureStore.getItemAsync(`${safe(key)}.count`)) ?? 0);
}

export const sessionStorage = {
    async getItem(key: string): Promise<string | null> {
        const count = await pieces(key);
        if (count === 0) return null;
        const parts = await Promise.all(
            Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${safe(key)}.${i}`)),
        );
        return parts.some((part) => part === null) ? null : parts.join("");
    },
    async setItem(key: string, value: string): Promise<void> {
        const before = await pieces(key);
        const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, "g")) ?? [];
        await Promise.all(parts.map((part, i) => SecureStore.setItemAsync(`${safe(key)}.${i}`, part)));
        await SecureStore.setItemAsync(`${safe(key)}.count`, String(parts.length));
        for (let i = parts.length; i < before; i += 1) await SecureStore.deleteItemAsync(`${safe(key)}.${i}`);
    },
    async removeItem(key: string): Promise<void> {
        const count = await pieces(key);
        await SecureStore.deleteItemAsync(`${safe(key)}.count`);
        for (let i = 0; i < count; i += 1) await SecureStore.deleteItemAsync(`${safe(key)}.${i}`);
    },
};
