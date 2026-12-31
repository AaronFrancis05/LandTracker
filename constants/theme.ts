// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/**
 * The approved look of 31 Dec 2026 (DESIGN.md): a warm cream page, white cards and one green.
 * The green is for what can be pressed or is chosen. Red is only for a problem with the land, for an error and for deleting.
 * There is no amber, orange, blue or purple.
 */
export const colors = {
    background: "#fdf9f3",
    // A card, a list and a field on the page.
    paper: "#fffdfa",
    // Something that can be chosen but is not, and what is pressed.
    soft: "#efebe0",
    // The second button, numbers of steps, and the circle on an empty page.
    sage: "#dbe5d2",
    // The one that is chosen.
    selected: "#ebf1e3",
    // The one tinted box that a page may have.
    notice: "#f3efe1",
    // Something was saved or sent.
    done: "#e0e9d8",
    // Only on the page to share a report.
    shareNote: "#e8eef5",
    // The empty part of a line of progress, and the grey shapes of a page that loads.
    track: "#e3e1d8",

    foreground: "#12201a",
    mutedForeground: "#35413a",
    // An example in an empty field. Lighter than typed words, so nobody thinks that it is filled in.
    placeholder: "#666e68",

    border: "#ebe4d8",
    fieldLine: "#dad2c3",
    // The edge of a white button.
    buttonLine: "#d6cebe",
    // Rings to choose with and rings of what is not done. At least 3:1, so they can be seen.
    control: "#717a74",
    switchOff: "#cfc9bb",
    // The small bar at the top of a sheet.
    handle: "#c9c1b0",

    primary: "#0d5039",
    primaryPressed: "#0a3e2c",
    onPrimary: "#ffffff",
    // A word on a photo, such as "In progress".
    badge: "#14733f",

    // On the green of the opening and on photos.
    onDark: "#ffffff",
    onDarkMuted: "#cfe0d5",
    // Behind words that lie on a photo, and behind a sheet.
    shade: "#0a1c14",

    destructive: "#a3221b",

    // Growth Map only: how much building was seen in an area.
    growthHigh: "#33705a",
    growthMedium: "#86ab9c",
    growthLow: "#cfded6",
} as const;

/** The logo on a light page and on a photo. See components/Logo.tsx. */
export const logoColors = {
    light: { house: "#0b4a36", leaf: "#2f6b2e", field: "#0f5238", furrow: "#e8cf8e", word: "#0b4a36" },
    dark: { house: "#ffffff", leaf: "#ffffff", field: "#e0cf94", furrow: "transparent", word: "#ffffff" },
    /** The land at the bottom of the opening, and the height lines on it and on empty photos. */
    land: "#0a4632",
    landEdge: "#a9a25c",
    landLine: "#5f8a68",
    pageLine: "#e3d9c5",
} as const;

/** Paper that falls once when every check has an answer. */
export const paperColors = ["#e3a03a", "#e8962e", "#5fa36b", "#4e9a5e", "#7dae57"] as const;

/** The app icon only (scripts/make-icons.mts). The icon in the new design waits for a yes from Aaron. */
export const markColors = {
    /** The start and the end of the soft shade behind the app icon. */
    ground: ["#23694c", "#123a2b"],
    iconLine: "#2f7355",
    ring: "#ffffff",
    sky: "#f8dd8c",
    house: "#1f5640",
    back: "#7dbd93",
    front: "#3f8f67",
} as const;

/** Google's own colours for its "G", which may not be changed. Only on the button to sign in with Google. */
export const googleColors = { red: "#ea4335", blue: "#4285f4", yellow: "#fbbc05", green: "#34a853" } as const;

/** Milliseconds. Things you press answer at once. Nothing bounces, shakes or repeats. */
export const motion = {
    press: 120,
    /** A chip, a tick, a switch. */
    quick: 150,
    /** A warning, a photo that has loaded. */
    normal: 200,
    /** The next question. */
    step: 250,
    slow: 300,
    sheetIn: 320,
    sheetOut: 220,
    /** The line that shows how far the checks are. */
    progress: 500,
    /** One breath of a loading outline. */
    pulse: 1200,
    paper: 900,
} as const;

/** The curves of the design: arriving, leaving, and moving from one place to another. */
export const curves = { out: [0.2, 0.8, 0.2, 1], in: [0.4, 0, 1, 1], move: [0.3, 0, 0.1, 1] } as const;

/** From this size of the phone's own letters, words that stand side by side go under each other. */
export const LARGE_TEXT = 1.25;

/** Archivo, a little narrow. Each weight is its own file (scripts/make-fonts.mts), so a weight is chosen by its name and never by fontWeight. */
export const fonts = { normal: "Archivo-Regular", medium: "Archivo-Medium", semibold: "Archivo-SemiBold", bold: "Archivo-Bold" } as const;

/** [size, line height]. Nothing is smaller than 15, except the names in the bottom bar. */
export const fontSizes = {
    xs: [15, 20],
    sm: [16, 22],
    /** Words to read under a title. */
    md: [17, 24],
    base: [18, 25],
    /** The name of a section. */
    lg: [19, 26],
    /** The name of a page beside the back button. */
    xl: [22, 28],
    /** Over a page that slides on a photo. */
    "2xl": [28, 33],
    /** A question, and a price. */
    "3xl": [32, 38],
    /** The five main pages. */
    "4xl": [36, 42],
} as const;

export const spacing = {
    0: 0, 0.5: 2, 1: 4, 1.5: 6, 2: 8, 2.5: 10, 3: 12, 3.5: 14, 4: 16, 4.5: 18, 5: 20,
    /** The side of every page. */
    5.5: 22,
    6: 24, 7: 28, 8: 32, 8.5: 34, 9: 36, 10: 40, 10.5: 42, 11: 44, 11.5: 46, 12: 48, 13: 52, 13.5: 54, 14: 56, 14.5: 58, 15: 60, 16: 64, 17: 68, 18: 72, 19: 76, 20: 80, 21: 84, 24: 96, 27: 108, 30: 120,
} as const;

export const radii = { control: 15, panel: 15, field: 13, chip: 17, tab: 18, photo: 14, thumb: 11, check: 8, sheet: 22, modal: 26 } as const;

/** The soft shadow of a card, of a white button, and of something that floats over a photo or a map. */
export const shadows = {
    card: { boxShadow: "0px 2px 6px rgba(60, 48, 24, 0.06)" },
    button: { boxShadow: "0px 2px 5px rgba(60, 48, 24, 0.07)" },
    float: { boxShadow: "0px 2px 8px rgba(20, 32, 26, 0.18)" },
    bar: { boxShadow: "0px -2px 8px rgba(60, 48, 24, 0.04)" },
} as const;

/** A page is never wider than this, on a tablet or on the web. */
export const PAGE_WIDTH = 480;

export const components = {
    /** The bar at the bottom. The names have no room to grow, so they are in one size: [size, line height]. */
    tabBar: { height: 67, iconSize: 25, name: [13, 16] },
} as const;
