// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/** Dark text on white, for reading outside in the sun. Red and amber are kept for problems and warnings only. */
export const colors = {
    background: "#ffffff",
    // The one quiet panel colour, for a note or a result. The page itself is white.
    surface: "#f2f5f2",
    foreground: "#12211b",
    mutedForeground: "#4a5a52",
    border: "#e0e6e1",
    // Edges of things you can press or type in. At least 3:1, so they can be seen.
    control: "#74847b",

    // The green of a land title. Buttons, links and the brand.
    primary: "#0f4c3a",
    onPrimary: "#ffffff",
    primarySoft: "#e1ece6",
    // The yellow of a survey marker. Only on green.
    beacon: "#f4b942",

    success: "#1b6e43",
    successSoft: "#e2f1e8",
    warning: "#7a4b00",
    warningSoft: "#fcf0d8",
    destructive: "#a8201a",
    destructiveSoft: "#fbe7e4",
} as const;

/** [size, line height, space between letters]. Nothing is smaller than 15, except the names in the bottom bar. */
export const fontSizes = {
    sm: [15, 22, 0],
    base: [17, 26, 0],
    lg: [20, 27, -0.2],
    xl: [24, 31, -0.3],
    "2xl": [30, 37, -0.5],
    "3xl": [40, 45, -0.9],
} as const;

export const spacing = {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 14: 56, 16: 64, 18: 72, 20: 80, 24: 96, 30: 120,
} as const;

/** Things you press are rounded less than the panels that hold them. */
export const radii = { control: 14, panel: 20 } as const;

export const components = {
    tabBar: { height: spacing[18], iconSize: spacing[6], itemPaddingVertical: spacing[2] },
} as const;
