// The only place colours, text sizes and spacing are defined. tailwind.config.js imports this file.

/** Dark text on white, for reading outside in the sun. Red and amber are kept for problems and warnings only. */
export const colors = {
    background: "#f0f3f0",
    card: "#ffffff",
    foreground: "#12211b",
    mutedForeground: "#4a5a52",
    border: "#d5dcd7",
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

/** [size, line height]. Nothing is smaller than 15. */
export const fontSizes = {
    sm: [15, 21],
    base: [17, 25],
    lg: [20, 26],
    xl: [24, 30],
    "2xl": [29, 35],
    "3xl": [36, 41],
} as const;

export const spacing = {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 9: 36, 10: 40, 11: 44, 12: 48, 14: 56, 16: 64, 18: 72, 20: 80, 24: 96, 30: 120,
} as const;

/** Things you press are rounded less than the panels that hold them. */
export const radii = { control: 12, panel: 16 } as const;

export const components = {
    tabBar: { height: spacing[16], iconSize: spacing[6], itemPaddingVertical: spacing[1] },
} as const;
