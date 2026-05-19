import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./renderer/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
} satisfies Config;
