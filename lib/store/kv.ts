/** The smallest storage the app needs. SQLite on phones, localStorage on the web, a Map in tests. */
export interface KeyValueStore {
    all(): Promise<[key: string, value: string][]>;
    /** Applies every change or none. A null value removes the key. */
    write(changes: [key: string, value: string | null][]): Promise<void>;
}

export function memoryStore(initial: [string, string][] = []): KeyValueStore {
    const data = new Map(initial);
    return {
        all: async () => [...data],
        write: async (changes) => {
            for (const [key, value] of changes) {
                if (value === null) data.delete(key);
                else data.set(key, value);
            }
        },
    };
}
