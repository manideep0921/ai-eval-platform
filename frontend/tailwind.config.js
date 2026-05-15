/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "'Fira Code'", "monospace"],
        sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
        body: ['"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        gh: {
          canvas:    "#0d1117",
          overlay:   "#161b22",
          inset:     "#1c2128",
          border:    "#30363d",
          muted:     "#21262d",
        },
        fg: {
          default:   "#e6edf3",
          muted:     "#8b949e",
          subtle:    "#484f58",
        },
        accent: {
          blue:   "#58a6ff",
          green:  "#3fb950",
          red:    "#f85149",
          amber:  "#d29922",
          purple: "#bc8cff",
          orange: "#db6d28",
        },
      },
      borderRadius: {
        DEFAULT: "6px",
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "12px",
        "2xl": "16px",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out forwards",
        "slide-up": "slideUp 0.2s ease-out forwards",
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
