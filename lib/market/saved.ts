import type { ListingCard } from "@/lib/market/types";
import type { LandStore, LandView } from "@/lib/store/landStore";

/** Kept on this phone only, so nobody else knows what somebody likes. It goes away when they sign out. */
const SAVED = "savedLand";

export const savedLand = (view: LandView): ListingCard[] => view.meta<ListingCard[]>(SAVED) ?? [];
export const isSaved = (view: LandView, id: string) => savedLand(view).some((land) => land.id === id);

export function toggleSaved(store: LandStore, land: ListingCard) {
    const { id, area_name, price_ugx, size_m2, purpose, tenure, interest, status, approx_latitude, approx_longitude, reviewed_at, photo, aerial } = land;
    // Only what a card shows is kept. A whole listing would be too much.
    const card = { id, area_name, price_ugx, size_m2, purpose, tenure, interest, status, approx_latitude, approx_longitude, reviewed_at, photo, aerial };
    return store.setMeta(SAVED, isSaved(store, id) ? savedLand(store).filter((other) => other.id !== id) : [card, ...savedLand(store)]);
}
