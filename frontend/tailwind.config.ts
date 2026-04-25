import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#08111f",
        panel: "#0d1728",
        border: "#22314d",
        muted: "#9eb0cb",
        ink: "#f5f7fb",
        brand: {
          DEFAULT: "#173a69",
          soft: "#234d87",
          accent: "#f59e0b",
        },
      },
      boxShadow: {
        glow: "0 24px 80px rgba(12, 22, 40, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
