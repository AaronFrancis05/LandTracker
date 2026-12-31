import { Group, Row, statusSigns, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import type { DisplayStatus } from "@/lib/checks";
import { checkName, type CheckLine } from "@/lib/landFile";

const ORDER: DisplayStatus[] = ["problem", "warning", "todo", "no_proof", "ok", "not_applicable"];

/** Problems first, then what needs care, then what is not done yet. */
export const inOrder = (lines: CheckLine[]) => [...lines].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

/** What to do first: solve a problem, or do the next check that must be done before anyone pays. */
export const whatNext = (lines: CheckLine[]) => [...lines.filter((line) => line.status === "problem"), ...lines.filter((line) => line.status === "todo" && line.check.critical)];

/** Checks with how each one stands. */
export const CheckRows = ({ lines, onOpen }: { lines: CheckLine[]; onOpen?(checkId: string): void }) => (
    <Group>
        {lines.map(({ check: { id }, status }) => (
            <Row key={id} label={checkName(id)} status={{ sign: statusSigns[status], text: t(`status.${status}`) }} onPress={onOpen && (() => onOpen(id))} />
        ))}
    </Group>
);

/** A sign for each check, where a check is only named and has no answer yet. */
export const checkIcons: Partial<Record<string, IconName>> = {
    buyer_citizenship: "user-round", seller_identity: "id-card", authority_to_sell: "user-lock", family_consent: "users", occupants: "house", site_visit: "footprints",
    neighbours: "signpost", disputes: "scale", protected_land: "trees", plot_size: "ruler", subdivision: "building", written_agreement: "handshake", clan_consent: "users",
    customary_certificate: "badge-check", registry_search: "search-check", title_match: "file-text", encumbrances: "banknote", boundary_survey: "route", lease_terms: "calendar-clock",
    landlord_consent: "landmark", ground_rent: "receipt",
};
