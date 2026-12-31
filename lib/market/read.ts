import type { LandStore, LandView } from "@/lib/store/landStore";

/** The time of the newest message that was open on this phone, for each conversation. */
const READ = "readMessages";
type Seen = Record<string, string>;

const seenIn = (view: LandView) => view.meta<Seen>(READ) ?? {};

export const isRead = (view: LandView, { id, last_at, last_message }: { id: string; last_at: string; last_message: string | null }) =>
    last_message === null || new Date(seenIn(view)[id] ?? 0).getTime() >= new Date(last_at).getTime();

export async function markRead(store: LandStore, id: string, at: string | undefined) {
    const seen = seenIn(store);
    if (at && seen[id] !== at) await store.setMeta(READ, { ...seen, [id]: at });
}
