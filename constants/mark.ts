/**
 * The mark of the app: a magnifying glass held over a home and its land. The app looks closely at land before anyone pays.
 * Drawn on a 100 by 100 square. Used by components/Mark.tsx and scripts/make-icons.mts.
 * It shows looking, not a result. Never put a tick, a shield or a badge on it.
 */
export const MARK = {
    /** `r` is the middle of the ring. */
    glass: { x: 43.5, y: 43.5, r: 31, ring: 7.5 },
    handle: { d: "M67.6 67.6L84.5 84.5", width: 13 },
    house: "M30.5 36L42 25.5Q43.5 24 45 25.5L56.5 36V60H30.5Z",
    /** The house has round corners because its edge is drawn too. */
    houseEdge: 4,
    door: "M39.3 62V43.5Q39.3 40 42.8 40H44.2Q47.7 40 47.7 43.5V62Z",
    /** The land behind the house and in front of it. Both run on under the ring. */
    back: "M0 55C16 47 32 47 46 51S72 56 90 46V100H0Z",
    front: "M0 63C16 53 32 53 46 57.5S72 62 90 53V100H0Z",
    furrow: { d: "M0 70.5C16 60.5 32 60.5 46 65S72 69.5 90 60.5", width: 2.4 },
} as const;
