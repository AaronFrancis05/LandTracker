/**
 * The mark of the app: a pin standing on a piece of land with two fields, on a 100 by 100 square.
 * Used by components/Mark.tsx and scripts/make-icons.mts. The pin marks a place. It never says that the land was checked.
 */
export const MARK = {
    side: "M46.42 48.29Q50.00 46.50 53.58 48.29L87.42 65.21Q91.00 67.00 91.00 71.00L91.00 71.00Q91.00 75.00 87.42 76.79L53.58 93.71Q50.00 95.50 46.42 93.71L12.58 76.79Q9.00 75.00 9.00 71.00L9.00 71.00Q9.00 67.00 12.58 65.21Z",
    top: "M46.42 48.29Q50.00 46.50 53.58 48.29L87.42 65.21Q91.00 67.00 87.42 68.79L53.58 85.71Q50.00 87.50 46.42 85.71L12.58 68.79Q9.00 67.00 12.58 65.21Z",
    field: "M29.5 77.25L70.5 56.75L87.42 65.21Q91.00 67.00 87.42 68.79L53.58 85.71Q50.00 87.50 46.42 85.71Z",
    pin: "M50 66 C47.20 58.26 28.5 50.92 28.5 30.5 C28.5 18.63 38.13 9.0 50 9.0 C61.87 9.0 71.5 18.63 71.5 30.5 C71.5 50.92 52.80 58.26 50 66Z",
    hole: { x: 50, y: 30.5, r: 8.4 },
    /** Where the pin touches the land. */
    foot: { x: 50, y: 66 },
    /** The corners of the land, from the back, in the order they are walked. */
    corners: [[50, 46.5], [91, 67], [50, 87.5], [9, 67]],
} as const;
