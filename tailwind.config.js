const { colors, fontSizes, radii, spacing } = require("./constants/theme.ts");

const toKebabCase = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Add any new folder that contains NativeWind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // There is only a light look. With the default, "media", NativeWind throws an error on the web as soon as the page loads.
  darkMode: "class",
  theme: {
    extend: {
      // Colours, text sizes, corners and spacing are defined in constants/theme.ts. Do not add any here.
      colors: Object.fromEntries(Object.entries(colors).map(([name, value]) => [toKebabCase(name), value])),
      spacing: Object.fromEntries(Object.entries(spacing).map(([step, value]) => [step, `${value}px`])),
      fontSize: Object.fromEntries(
        Object.entries(fontSizes).map(([name, [size, line, letters]]) => [name, [`${size}px`, { lineHeight: `${line}px`, letterSpacing: `${letters}px` }]]),
      ),
      borderRadius: Object.fromEntries(Object.entries(radii).map(([name, value]) => [name, `${value}px`])),
      fontFamily: {
        // Files are loaded in app/_layout.tsx.
        sans: ["sans"],
        "sans-semibold": ["sans-semibold"],
        "sans-bold": ["sans-bold"],
        display: ["display"],
      },
    },
  },
  plugins: [],
}
