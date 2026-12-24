const { colors, spacing } = require("./constants/theme.ts");

const toKebabCase = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Add any new folder that contains NativeWind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // Colours and spacing are defined in constants/theme.ts. Do not add any here.
      colors: Object.fromEntries(Object.entries(colors).map(([name, value]) => [toKebabCase(name), value])),
      spacing: Object.fromEntries(Object.entries(spacing).map(([step, value]) => [step, `${value}px`])),
      fontFamily: {
        sans: ["sans-regular"],
        "sans-light": ["sans-light"],
        "sans-regular": ["sans-regular"],
        "sans-medium": ["sans-medium"],
        "sans-semibold": ["sans-semibold"],
        "sans-bold": ["sans-bold"],
        "sans-extrabold": ["sans-extrabold"],
      },
    },
  },
  plugins: [],
}
