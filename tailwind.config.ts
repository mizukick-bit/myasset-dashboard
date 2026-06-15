import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: "#1F6FB2",
        gain: "#d83b51",
        loss: "#1a9e6b",
      },
    },
  },
  plugins: [],
};

export default config;
