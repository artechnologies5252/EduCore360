import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: {
      ink: "#17231f", muted: "#68756f", line: "#e5ebe7",
      brand: { DEFAULT: "#176b52", dark: "#10533f", soft: "#e8f4ef" },
      canvas: "#f6f8f7"
    },
    boxShadow: { soft: "0 8px 30px rgba(20, 48, 37, .06)" }
  }},
  plugins: []
};
export default config;
