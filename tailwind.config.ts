import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/broadcaster/**/*.{js,ts,jsx,tsx}",
    "./components/broadcaster/**/*.{js,ts,jsx,tsx}",
  ],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        accent: {
          kick: "#53fc18",
          twitch: "#9146ff",
        },
      },
      borderRadius: {
        studio: "12px",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
      },
      animation: {
        pulseLive: "pulseLive 2s ease-in-out infinite",
      },
      keyframes: {
        pulseLive: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(1.08)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
