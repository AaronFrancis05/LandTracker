import type { CheckContent } from "../types.ts";
import { allChecks } from "./all.ts";
import { customaryChecks } from "./customary.ts";
import { registeredChecks } from "./registered.ts";

/** Raise this, and the check's own version, whenever the meaning of a check changes. */
export const CONTENT_VERSION = 2;

/** In the order people should do them: the buyer, papers and people first, then the visit, then the agreement. */
const ORDER = [
    "buyer_citizenship",
    "seller_identity",
    "authority_to_sell",
    "registry_search",
    "title_match",
    "encumbrances",
    "lease_terms",
    "landlord_consent",
    "ground_rent",
    "clan_consent",
    "customary_certificate",
    "family_consent",
    "site_visit",
    "occupants",
    "neighbours",
    "disputes",
    "protected_land",
    "plot_size",
    "subdivision",
    "boundary_survey",
    "written_agreement",
];

export const checks: CheckContent[] = [...allChecks, ...registeredChecks, ...customaryChecks].sort(
    (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id),
);

export const checkById = new Map(checks.map((check) => [check.id, check]));
export const checkOrder: readonly string[] = ORDER;
