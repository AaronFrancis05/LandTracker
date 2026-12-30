const { withAndroidStyles } = require("expo/config-plugins");
const { colors } = require("../constants/theme.ts");

/** Android's calendar and clock (components/DateField.tsx) take their look from the theme of the app. The newest ones need Material 3. It also gives the app its first background. */
const PARENT = "Theme.Material3.Light.NoActionBar";
const LOOK = {
    // The glass on green, as on the phone's splash screen. Without it a slow phone shows white before the first page is drawn.
    "android:windowBackground": "@drawable/ic_launcher_background",
    // White, without the pale green Material lays over anything that floats.
    elevationOverlayEnabled: "false",
    colorPrimary: colors.primary,
    colorOnPrimary: colors.onPrimary,
    colorPrimaryContainer: colors.primary,
    colorOnPrimaryContainer: colors.onPrimary,
    colorSecondaryContainer: colors.soft,
    colorOnSecondaryContainer: colors.foreground,
    colorTertiaryContainer: colors.soft,
    colorOnTertiaryContainer: colors.foreground,
    colorSurface: colors.paper,
    colorSurfaceContainerHigh: colors.paper,
    colorSurfaceContainerHighest: colors.surface,
    colorOnSurface: colors.foreground,
    colorOnSurfaceVariant: colors.mutedForeground,
    colorOutline: colors.control,
    colorOutlineVariant: colors.border,
};

module.exports = (config) =>
    withAndroidStyles(config, (next) => {
        const theme = next.modResults.resources.style?.find(({ $ }) => $.name === "AppTheme");
        if (!theme) throw new Error("with-material-theme: AppTheme is missing");
        theme.$.parent = PARENT;
        const others = (theme.item ?? []).filter(({ $ }) => !($.name in LOOK));
        theme.item = [...others, ...Object.entries(LOOK).map(([name, value]) => ({ $: { name }, _: value }))];
        return next;
    });
