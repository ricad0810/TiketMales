/** @type {import('tailwindcss').Config} */
const OPS_FONT = ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", '"Liberation Mono"', "monospace"];

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: OPS_FONT,
        serif: OPS_FONT,
        mono: OPS_FONT,
      },
    },
  },
  plugins: [],
}