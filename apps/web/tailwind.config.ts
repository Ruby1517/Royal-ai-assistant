import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        cloud: "#f8fafc",
        royal: {
          50: "#eef4ff",
          100: "#d8e6ff",
          200: "#b4cdff",
          300: "#84a9ff",
          400: "#5b7cff",
          500: "#3d57ff",
          600: "#2e3fe8",
          700: "#2631c1",
          800: "#232d98",
          900: "#232c78",
        },
        gold: {
          400: "#f7d06b",
          500: "#efbc4f",
          600: "#d49a2d",
        },
      },
      boxShadow: {
        halo: "0 20px 60px rgba(61, 87, 255, 0.18)",
      },
      backgroundImage: {
        "hero-grid":
          "radial-gradient(circle at top, rgba(61, 87, 255, 0.22), transparent 32%), linear-gradient(rgba(17, 24, 39, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(17, 24, 39, 0.06) 1px, transparent 1px)",
      },
      backgroundSize: {
        "hero-grid": "auto, 40px 40px, 40px 40px",
      },
    },
  },
  plugins: [],
};

export default config;
