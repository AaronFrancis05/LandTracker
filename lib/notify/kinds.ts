import type { Href } from "expo-router";

/** Everything that somebody can be told about. The same list is in the database. */
export const NOTICES = [
    "message", "client_message", "visit", "visit_answer", "listing_live", "listing_back", "listing_removed", "new_land", "agreed", "job", "offer", "chosen", "done",
    "client", "client_answer", "task", "found", "call", "call_me", "pro_result", "review", "review_pro",
] as const;
export type NoticeKind = (typeof NOTICES)[number];

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The page for a notification. It is made here from the kind and an id, so a message can never open a page of its own choice. */
export function pageFor(data: unknown): Href | null {
    if (!data || typeof data !== "object") return null;
    const { kind, about, land } = data as Record<string, unknown>;
    const id = typeof about === "string" && ID.test(about) ? about : null;
    const landId = typeof land === "string" && ID.test(land) ? land : null;
    switch (kind as NoticeKind) {
        case "new_land":
            return "/alerts";
        case "pro_result":
            return "/work";
        case "message":
        case "visit":
        case "visit_answer":
            return id ? { pathname: "/enquiry/[id]", params: { id } } : null;
        case "listing_live":
        case "listing_back":
        case "listing_removed":
        case "agreed":
            return landId ? { pathname: "/file/[id]/sell", params: { id: landId } } : null;
        case "job":
        case "chosen":
            return id ? { pathname: "/work/[id]", params: { id } } : null;
        case "offer":
        case "done":
            return id ? { pathname: "/request/[id]", params: { id } } : null;
        case "client":
        case "client_message":
            return id ? { pathname: "/work/grant/[id]", params: { id } } : null;
        case "client_answer":
            return id ? { pathname: "/grant/[id]", params: { id } } : null;
        case "task":
        case "call_me":
            return id ? { pathname: "/visit", params: { task: id } } : null;
        case "found":
            return landId && id ? { pathname: "/abroad/[id]/visit", params: { id: landId, visit: id } } : null;
        case "call":
            return landId && id ? { pathname: "/abroad/[id]/live", params: { id: landId, visit: id } } : null;
        case "review":
            return id ? { pathname: "/review/[id]", params: { id } } : null;
        case "review_pro":
            return id ? { pathname: "/review/pro/[id]", params: { id } } : null;
        default:
            return null;
    }
}
