import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0b1220",
          50: "#151d2e",
          100: "#101926",
          200: "#1a2438",
        },
        gold: {
          DEFAULT: "#c9a227",
          light: "#e4c65a",
          muted: "#8a7424",
        },
        fg: {
          ink: "#e8edf5",
          muted: "#8b9bb5",
          line: "#243047",
          accent: "#c9a227",
          good: "#3d9a6e",
          bad: "#c94d6a",
        },
      },
      fontFamily: {
        sans: ["Segoe UI", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;