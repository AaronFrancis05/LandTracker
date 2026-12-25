import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";

import type { KeyValueStore } from "./kv";

let opening: Promise<SQLiteDatabase> | undefined;

function open(): Promise<SQLiteDatabase> {
    opening ??= (async () => {
        const db = await openDatabaseAsync("landtracker.db");
        await db.execAsync(
            "PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);",
        );
        return db;
    })();
    return opening;
}

export const deviceStore: KeyValueStore = {
    async all() {
        const rows = await (await open()).getAllAsync<{ key: string; value: string }>("SELECT key, value FROM kv");
        return rows.map((row) => [row.key, row.value]);
    },
    async write(changes) {
        const db = await open();
        await db.withExclusiveTransactionAsync(async (tx) => {
            for (const [key, value] of changes) {
                if (value === null) await tx.runAsync("DELETE FROM kv WHERE key = ?", key);
                else await tx.runAsync("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", key, value);
            }
        });
    },
};
