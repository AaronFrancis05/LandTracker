/** One answer from a reviewer who looked at the seller's ID. */
export interface IdAnswer {
    result: "ok" | "problem";
    /** YYYY-MM-DD */
    seen_on: string;
}

/** "seen" says only that a person saw the ID on that day. It never says that the seller owns the land. */
export type SellerIdNow = { is: "needed" } | { is: "sent" } | { is: "seen"; on: string } | { is: "problem"; on: string };

/**
 * `sent`: an ID is in the locked storage. `answersWhenSent`: how many answers there were when this phone sent the last one,
 * so an old "problem" does not stay on the page after a better photo was sent.
 */
export function sellerIdState(answers: IdAnswer[], sent: boolean, answersWhenSent?: number): SellerIdNow {
    const on = answers.map((answer) => answer.seen_on).sort().at(-1);
    if (!on) return { is: sent || answersWhenSent !== undefined ? "sent" : "needed" };
    const newest = answers.filter((answer) => answer.seen_on === on);
    const problems = newest.filter((answer) => answer.result === "problem").length;
    if (problems === 0) return { is: "seen", on };
    // Two different answers on one day: the app cannot tell which came last, so it claims nothing.
    if (problems < newest.length || answersWhenSent === answers.length) return { is: "sent" };
    return { is: "problem", on };
}
