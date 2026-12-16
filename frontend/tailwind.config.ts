import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--pd-bg)",
        surface: "var(--pd-surface)",
        "surface-subtle": "var(--pd-surface-subtle)",
        foreground: "var(--pd-text-primary)",
        muted: {
          DEFAULT: "var(--pd-surface-subtle)",
          foreground: "var(--pd-text-secondary)",
        },
        accent: {
          DEFAULT: "var(--pd-accent)",
          hover: "var(--pd-accent-hover)",
          soft: "var(--pd-accent-soft)",
          foreground: "#FFFFFF",
        },
        border: "var(--pd-border)",
        "border-strong": "var(--pd-border-strong)",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        card: "var(--pd-radius-card)",
        control: "var(--pd-radius-control)",
      },
      boxShadow: {
        card: "var(--pd-shadow-card)",
        subtle: "var(--pd-shadow-subtle)",
        modal: "var(--pd-shadow-modal)",
      },
      spacing: {
        sidebar: "var(--pd-sidebar-width)",
        topbar: "var(--pd-topbar-height)",
      },
    },
  },
  plugins: [],
};

export default config;
