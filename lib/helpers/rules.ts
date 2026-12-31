import type { DisplayStatus } from "@/lib/checks";

import { AFTER_STEPS, VISIT_ASKS, type AfterStep, type MyPro, type RequestRow, type SentVisit, type Visit, type VisitAnswers, type VisitAsk, type VisitTask } from "./types.ts";

// Pure rules, with tests. Screens only show what these say.

// ---------------------------------------------------------------- two people looked at the same land
export type Compared = "same" | "different" | "unknown";
export interface VisitComparison {
    size: Compared;
    lives: Compared;
    road: Compared;
    seller: Compared;
    /** The two did not see the same seller. */
    stop: boolean;
}
/** Two people who walk along the edges never get the same number, so a small difference is not one. */
export const SIZE_DIFFERENCE = 0.1;

const compare = <T>(first: T | null | undefined, second: T | null | undefined, same: (a: T, b: T) => boolean = (a, b) => a === b): Compared =>
    first === null || first === undefined || second === null || second === undefined || first === "not_sure" || second === "not_sure" ? "unknown" : same(first, second) ? "same" : "different";

export function compareVisits(first: VisitAnswers, second: VisitAnswers): VisitComparison {
    const seller = compare(first.seller_is, second.seller_is);
    return {
        size: compare(first.size_m2, second.size_m2, (a, b) => Math.abs(a - b) <= SIZE_DIFFERENCE * Math.max(a, b)),
        lives: compare(first.lives_there, second.lives_there),
        road: compare(first.road, second.road),
        seller,
        stop: seller === "different",
    };
}

/** Two visits by two different people, the newest of each. Nobody is compared with themselves. */
export function twoVisits(visits: readonly SentVisit[]): [SentVisit, SentVisit] | null {
    const newest = [...visits].sort((a, b) => b.sent_at.localeCompare(a.sent_at));
    const [first] = newest;
    const second = newest.find((visit) => visit.grant_id !== first?.grant_id);
    return first && second ? [first, second] : null;
}

// ---------------------------------------------------------------- before any money
export const MONEY_STEPS = ["two_visits", "measured", "search", "owner", "neighbours", "advocate", "agreement"] as const;
export type MoneyStep = (typeof MONEY_STEPS)[number];
export type StepState = "done" | "open" | "problem";

export interface MoneyFacts {
    visits: readonly SentVisit[];
    requests: readonly Pick<RequestRow, "kind" | "status" | "outcome" | "size_m2">[];
    /** The user's own checks. A check that is not on the list does not fit this kind of land. */
    checks: ReadonlyMap<string, DisplayStatus>;
}

const stateOf = (status: DisplayStatus | undefined): StepState => (status === "problem" ? "problem" : status === "ok" ? "done" : "open");
/** The worst of several checks. One that does not fit this land is left out. */
function together(checks: MoneyFacts["checks"], ids: string[]): StepState {
    const states = ids.flatMap((id) => (checks.has(id) ? [stateOf(checks.get(id))] : []));
    return states.includes("problem") ? "problem" : states.length > 0 && states.every((state) => state === "done") ? "done" : "open";
}

export function beforeMoney({ visits, requests, checks }: MoneyFacts): Record<MoneyStep, StepState> {
    const pair = twoVisits(visits);
    const advocates = requests.filter((one) => one.kind === "advocate" && one.status === "done");
    return {
        two_visits: !pair ? "open" : compareVisits(...pair).stop ? "problem" : "done",
        measured: requests.some((one) => one.kind === "surveyor" && one.status === "done" && one.size_m2 !== null) ? "done" : "open",
        search: together(checks, ["registry_search"]),
        owner: together(checks, ["seller_identity", "authority_to_sell", "title_match"]),
        neighbours: together(checks, ["neighbours", "disputes"]),
        advocate: advocates.some((one) => one.outcome === "problem") ? "problem" : advocates.some((one) => one.outcome === "no_problem_seen") ? "done" : "open",
        agreement: together(checks, ["written_agreement"]),
    };
}

/** How it stands: a problem always comes first, and "all answered" never means that the land is good. */
export function moneyResult(steps: Record<MoneyStep, StepState>): { kind: "stop" | "wait" | "answered"; open: number } {
    const states = Object.values(steps);
    const open = states.filter((state) => state !== "done").length;
    return { kind: states.includes("problem") ? "stop" : open > 0 ? "wait" : "answered", open };
}

// ---------------------------------------------------------------- after the sale
/** The first step that is not done yet, in the order they come. Null when all are done. */
export const nextAfter = (done: ReadonlySet<AfterStep>): AfterStep | null => AFTER_STEPS.find((step) => !done.has(step)) ?? null;

// ---------------------------------------------------------------- certificates
export type CertificateNote = { is: "fine" } | { is: "missing"; year: number } | { is: "soon"; year: number };
/** Certificates end every 31 December. From November on we ask for the next one. */
export function certificateNote(pro: Pick<MyPro, "kind" | "papers" | "year">, today: string): CertificateNote {
    if (pro.kind === "company") return { is: "fine" };
    const has = (year: number) => pro.papers.some((paper) => paper.kind === "certificate" && paper.year === year);
    if (!has(pro.year)) return { is: "missing", year: pro.year };
    if (Number(today.slice(5, 7)) >= 11 && !has(pro.year + 1)) return { is: "soon", year: pro.year + 1 };
    return { is: "fine" };
}

// ---------------------------------------------------------------- what somebody at the land still has to do
export const NEEDED_CORNERS = 4;
export const NEEDED_NEIGHBOURS = 2;
export type TaskStep = VisitAsk | "size" | "seller" | "extra";

export function taskSteps(task: Pick<VisitTask, "asks" | "extra" | "photos" | keyof VisitAnswers>): { step: TaskStep; done: boolean }[] {
    const corners = task.photos.filter((photo) => photo.kind === "corner").length;
    const done: Record<TaskStep, boolean> = {
        corners: corners >= NEEDED_CORNERS,
        road: task.road !== null,
        lives: task.lives_there !== null,
        neighbours: task.neighbours.length >= NEEDED_NEIGHBOURS,
        lc1: task.lc1_met !== null,
        size: task.size_m2 !== null,
        seller: task.seller_is !== null,
        extra: Boolean(task.extra_answer),
    };
    // The size and the seller are always asked, since that is what two visits are compared by.
    const steps: TaskStep[] = [...VISIT_ASKS.filter((ask) => task.asks.includes(ask)), "size", "seller", ...(task.extra ? (["extra"] as const) : [])];
    return steps.map((step) => ({ step, done: done[step] }));
}

/** A photo further away than this is not from the plot. Phones are often 20 or 30 metres wrong. */
export const NEAR_METRES = 150;
export type PhotoPlace = "none" | "at_plot" | "far" | "no_place";
export function photoPlace(photos: SentVisit["photos"]): PhotoPlace {
    if (photos.length === 0) return "none";
    if (photos.some((photo) => photo.metres !== null && photo.metres > NEAR_METRES)) return "far";
    return photos.some((photo) => photo.metres === null) ? "no_place" : "at_plot";
}

/** How far two places are from each other, over the ground. */
export function metresBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
    const turn = Math.PI / 180;
    const up = Math.sin(((b.latitude - a.latitude) * turn) / 2) ** 2;
    const across = Math.sin(((b.longitude - a.longitude) * turn) / 2) ** 2;
    return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(up + Math.cos(a.latitude * turn) * Math.cos(b.latitude * turn) * across)));
}

/** The visits that a video call can belong to: still open, and by somebody who may use video. The next one comes first. */
export const callVisits = (visits: readonly Visit[], allowed: readonly { id: string }[], now: Date): Visit[] =>
    visits
        .filter((visit) => !visit.sent_at && new Date(visit.expires_at) > now && allowed.some((grant) => grant.id === visit.grant_id))
        .sort((a, b) => a.visit_at.localeCompare(b.visit_at));
