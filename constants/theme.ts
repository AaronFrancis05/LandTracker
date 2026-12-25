// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/** Dark text on white and pale sage, for reading outside in the sun. Red and amber are kept for problems and warnings only. */
export const colors = {
    // The page. Cards and fields on it are white, so they stand out without lines or shadows.
    background: "#f0f4ea",
    surface: "#ffffff",
    // A deeper sage: quiet buttons, notes, the chosen answer, and a card while it is pressed.
    soft: "#dfe7d4",
    foreground: "#1c231f",
    mutedForeground: "#4d5a50",
    border: "#e2e8da",
    // Edges of fields and of things you can press. At least 3:1, so they can be seen.
    control: "#748272",

    // The green of a land title. Headings, buttons, links and the brand.
    primary: "#1f5640",
    onPrimary: "#ffffff",

    // The dark land panel, with height lines on it. Used once on a screen.
    dark: "#262a27",
    darkLine: "#434a44",
    onDark: "#ffffff",
    onDarkMuted: "#c5cdc3",
    onDarkSuccess: "#8fd6ac",
    onDarkProblem: "#ffa99c",
    // The pale yellow of a survey marker. On the dark panel, on green and on photos.
    beacon: "#f3dc93",

    success: "#1b6e43",
    warning: "#7a4b00",
    destructive: "#a8201a",
    // Only behind a red button while it is pressed. A problem is a solid red sign, never a pink box.
    destructiveSoft: "#fbe7e4",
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

/** Milliseconds. Things you press answer at once; only the opening takes longer. */
export const motion = { quick: 160, normal: 260, slow: 420 } as const;

/** [size, line height, space between letters]. Nothing is smaller than 15, except the names in the bottom bar. */
export const fontSizes = {
    sm: [15, 22, -0.1],
    base: [17, 26, -0.2],
    lg: [20, 27, -0.3],
    xl: [24, 31, -0.5],
    "2xl": [30, 37, -0.8],
    "3xl": [38, 44, -1.2],
} as const;

export const spacing = {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 14: 56, 16: 64, 18: 72, 20: 80, 24: 96, 30: 120,
} as const;

/** Things you press are rounded least, then the cards that hold them, then the page that slides over a photo. */
export const radii = { control: 12, panel: 18, sheet: 28 } as const;

export const components = {
    tabBar: { height: spacing[20], iconSize: spacing[6], itemPaddingVertical: spacing[2] },
} as const;
