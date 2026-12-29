// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/**
 * A white page, warm grey tiles on it, and green only on chosen sections and buttons.
 * Red and amber are kept for problems and warnings only.
 */
export const colors = {
    background: "#ffffff",
    // A tile, a row or a round button on the page.
    surface: "#f5f4f0",
    // On a tile, on the dark ground or on a photo: fields, round icons, the price.
    paper: "#ffffff",
    // A tile while it is pressed, the chosen answer inside a card, and the empty part of a line.
    soft: "#e9e7e0",
    foreground: "#131613",
    mutedForeground: "#5a5953",
    border: "#e6e4dd",
    // Edges of fields and of things you can press. At least 3:1, so they can be seen.
    control: "#7a7971",

    // The green of a land title. The main button, the open tab and one large tile.
    primary: "#1f5640",
    onPrimary: "#ffffff",

    // The dark land panel, with height lines on it. Used once on a screen.
    dark: "#14241d",
    darkLine: "#274234",
    onDark: "#ffffff",
    onDarkMuted: "#c3cec7",
    onDarkSuccess: "#7fd3a4",
    onDarkProblem: "#ff9a8b",
    // The pale yellow of a survey marker: one bright tile, and labels on a photo.
    beacon: "#f3dc93",

    success: "#1b6e43",
    warning: "#7a4b00",
    destructive: "#a8201a",
    destructiveSoft: "#fbe7e4",

    // The small round mark on a check, and the line around the plot. Never for words.
    markOk: "#1b8a52",
    markCareful: "#b87400",
    markProblem: "#d03a2b",
    markTodo: "#d5d2c9",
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

/** Milliseconds. Things you press answer at once; only the opening takes longer. */
export const motion = { quick: 160, normal: 260, slow: 420 } as const;

/** [size, line height, space between letters]. Nothing is smaller than 15, except the names in the bottom bar. */
export const fontSizes = {
    sm: [15, 22, -0.1],
    base: [17, 26, -0.2],
    lg: [20, 27, -0.3],
    xl: [24, 31, -0.5],
    "2xl": [30, 37, -0.8],
    "3xl": [38, 50, -1.4],
    // Only for a number or a price that is the first thing to see.
    "4xl": [54, 64, -2.4],
    "5xl": [76, 82, -4],
} as const;

export const spacing = {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 14: 56, 16: 64, 18: 72, 20: 80, 24: 96, 30: 120,
} as const;

/** Buttons are fully round. Fields are rounded least, then the tiles, then the page that slides over a photo. */
export const radii = { control: 18, panel: 26, sheet: 34 } as const;

/** Something that floats over the page: the bar with the tabs, the button at the bottom. */
export const lift = { boxShadow: `0px 10px 30px ${colors.foreground}26` } as const;

export const components = {
    /** The bar floats over the page, this far from the bottom. */
    tabBar: { height: spacing[16], iconSize: spacing[6], gap: spacing[3] },
} as const;
