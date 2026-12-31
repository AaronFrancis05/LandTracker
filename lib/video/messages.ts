import type { FromCall } from "./types";

/** What the page with the picture said. Anything else is left alone. */
export function readCall(words: unknown): FromCall | null {
    if (typeof words !== "string") return null;
    try {
        const message = JSON.parse(words) as FromCall | null;
        return message && typeof message === "object" && "is" in message ? message : null;
    } catch {
        return null;
    }
}
