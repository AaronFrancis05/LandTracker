import type { KeyValueStore } from "./kv";

const PREFIX = "landtracker:";

export const deviceStore: KeyValueStore = {
    async all() {
        if (typeof localStorage === "undefined") return [];
        return Object.entries(localStorage)
            .filter(([key]) => key.startsWith(PREFIX))
            .map(([key, value]) => [key.slice(PREFIX.length), String(value)]);
    },
    async write(changes) {
        for (const [key, value] of changes) {
            if (value === null) localStorage.removeItem(PREFIX + key);
            else localStorage.setItem(PREFIX + key, value);
        }
    },
};
