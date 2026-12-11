/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./templates/**/*.html",
    "./apps/**/*.py",
    "./static/js/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#163C6D",
          secondary: "#6E95D1",
          accent: "#F6EDED",
        },
        surface: {
          main: "#F8FAFC",
          card: "#FFFFFF",
        },
        ink: {
          primary: "#0F172A",
          secondary: "#64748B",
        },
        border: {
          DEFAULT: "#E2E8F0",
        },
        status: {
          success: "#16A34A",
          warning: "#D97706",
          error: "#DC2626",
          info: "#2563EB",
        },
      },
      fontFamily: {
        sans: ["Poppins", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.06)",
        elevated: "0 10px 15px -3px rgb(15 23 42 / 0.08), 0 4px 6px -4px rgb(15 23 42 / 0.06)",
      },
    },
  },
  plugins: [],
};