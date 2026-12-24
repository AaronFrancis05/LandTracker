import type { CheckStatus, Interest, Tenure } from "@/lib/checks";

/** Row shapes match the database columns, so nothing has to be renamed on the way. */
export interface LandFile {
    id: string;
    title: string;
    tenure: Tenure;
    interest: Interest;
    district: string | null;
    county: string | null;
    subcounty: string | null;
    parish: string | null;
    village: string | null;
    block: string | null;
    plot: string | null;
    volume: string | null;
    folio: string | null;
    size_m2: number | null;
    latitude: number | null;
    longitude: number | null;
    content_version: number;
    created_at: string;
    archived_at: string | null;
}

export interface CheckResult {
    land_file_id: string;
    check_id: string;
    status: CheckStatus;
    note: string | null;
    reason: string | null;
    checked_by_name: string | null;
    checked_on: string | null;
    rule_version: number;
    /** The server version this device last saw. 0 means never saved online. */
    version: number;
    /** Another device's answer to the same check. The user picks one. */
    conflict?: CheckResult;
}

export const RELATIONS = ["seller", "spouse", "landlord", "occupant", "neighbour", "lc1", "witness", "other"] as const;
export type Relation = (typeof RELATIONS)[number];

export interface Person {
    id: string;
    land_file_id: string;
    name: string;
    relation: Relation;
    phone: string | null;
    note: string | null;
}

export type DocumentKind = "photo" | "pdf" | "search_letter" | "site_photo";

export interface LandDocument {
    id: string;
    land_file_id: string;
    check_id: string | null;
    kind: DocumentKind;
    storage_path: string;
    sha256: string;
    mime_type: string;
    issued_on: string | null;
    captured_in_app: boolean;
    captured_latitude: number | null;
    captured_longitude: number | null;
    created_at: string;
    /** The copy on this phone. Kept until it has been uploaded. */
    local_uri?: string;
}

export interface ServerRows {
    files: LandFile[];
    checks: CheckResult[];
    people: Person[];
    documents: LandDocument[];
}
