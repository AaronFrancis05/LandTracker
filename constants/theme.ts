// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/**
 * Black, grey and one green. The green is for what can be pressed or is chosen, and for one card on a page.
 * Red is only for a problem with the land, for an error and for deleting. No other colours.
 */
export const colors = {
    background: "#ffffff",
    // A list, a card or the search field on the page.
    surface: "#f5f5f5",
    // On a card or on a photo: fields, buttons, the price.
    paper: "#ffffff",
    // Something that is pressed, a second button, and the empty part of a line.
    soft: "#e8e8e8",
    foreground: "#1a1c1a",
    mutedForeground: "#5c5e5c",
    // An example in an empty field. Lighter than typed words, so nobody thinks that it is filled in.
    placeholder: "#6f716f",
    border: "#e0e0e0",
    // Edges of fields and of things you can press. At least 3:1, so they can be seen.
    control: "#767876",

    // The green of a land title.
    primary: "#1f5640",
    onPrimary: "#ffffff",

    // On the green of the opening.
    onDark: "#ffffff",
    onDarkMuted: "#c3cec7",

    destructive: "#b3261e",
    destructiveSoft: "#fbeae8",
} as const;

/** The app's own mark only: a magnifying glass over a home and its land. See components/Mark.tsx. */
export const markColors = {
    /** The start and the end of the soft shade behind the app icon. */
    ground: ["#23694c", "#123a2b"],
    iconLine: "#2f7355",
    /** The one green under the opening. The phone's own splash screen has the same (app.json). */
    deep: "#174634",
    line: "#235a44",
    ring: "#ffffff",
    sky: "#f8dd8c",
    house: "#1f5640",
    back: "#7dbd93",
    front: "#3f8f67",
} as const;

/** Google's own colours for its "G", which may not be changed. Only on the button to sign in with Google. */
export const googleColors = { red: "#ea4335", blue: "#4285f4", yellow: "#fbbc05", green: "#34a853" } as const;

/** Milliseconds. Things you press answer at once, and nothing but the opening takes longer than this. */
export const motion = { quick: 120, normal: 200, slow: 300, /** One breath of a loading outline. */ pulse: 900 } as const;

/** From this size of the phone's own letters, words that stand side by side go under each other. */
export const LARGE_TEXT = 1.25;

/**
 * [size, line height, space between letters], for the phone's own font. Only large letters stand closer together.
 * Nothing is smaller than 15, except the names in the bottom bar.
 */
export const fontSizes = {
    sm: [15, 20, 0],
    base: [17, 24, 0],
    lg: [20, 26, -0.2],
    xl: [22, 28, -0.3],
    "2xl": [26, 32, -0.4],
    "3xl": [32, 38, -0.6],
    // The name of the app in the opening, and the first line on the first page.
    "4xl": [40, 46, -1],
} as const;

export const spacing = {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 13: 52, 14: 56, 16: 64, 18: 72, 20: 80, 24: 96, 30: 120,
} as const;

/** Buttons and fields, then lists and cards, then the page that slides over a photo. */
export const radii = { control: 12, panel: 16, sheet: 24 } as const;

/** Something that floats over a photo or a map. */
export const lift = { boxShadow: `0px 2px 8px ${colors.foreground}33` } as const;

export const components = {
    /** The bar at the bottom. The names have no room to grow, so they are in one size: [size, line height]. */
    tabBar: { height: spacing[16], iconSize: spacing[6], name: [12, 16] },
} as const;
