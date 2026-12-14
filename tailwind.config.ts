// ═══════════════════════════════════════════════════════════════════════════
// TAILWIND CONFIG — SISTEMA DE TOKENS SEMANTICOS oklch
// 2 paletas (Petroleo, Indigo) x 2 modos — los valores viven en globals.css.
// Los componentes consumen clases semanticas, nunca colores oklch directos.
// ═══════════════════════════════════════════════════════════════════════════
import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  // El modo oscuro se activa con la clase .dark en <html> (la escribe next-themes).
  // No se usa "media": el usuario debe poder sobreescribir la preferencia del SO.
  darkMode: ["class"],

  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],

  theme: {
    extend: {
      colors: {
        // ── Fondos y texto ───────────────────────────────────────────────
        background: 'oklch(var(--bg) / <alpha-value>)',
        foreground: 'oklch(var(--fg) / <alpha-value>)',
        'muted-foreground': 'oklch(var(--muted-fg) / <alpha-value>)',
        border: 'oklch(var(--border) / <alpha-value>)',

        // ── Escalera de superficie: la elevacion es borde + superficie ───
        surface: 'oklch(var(--surface) / <alpha-value>)',
        'surface-2': 'oklch(var(--surface-2) / <alpha-value>)',
        'surface-raised': 'oklch(var(--surface-raised) / <alpha-value>)',
        'surface-overlay': 'oklch(var(--surface-overlay) / <alpha-value>)',
        'hover-background': 'oklch(var(--hover-bg) / <alpha-value>)',

        // Cromo del encabezado de tabla. Token propio porque en las paletas
        // oscuras sube y en las claras baja.
        th: 'oklch(var(--th-bg) / <alpha-value>)',

        // ── Acento primario ──────────────────────────────────────────────
        primary: 'oklch(var(--primary) / <alpha-value>)',
        'primary-fg': 'oklch(var(--primary-fg) / <alpha-value>)',
        'primary-bg': 'oklch(var(--primary-bg) / <alpha-value>)',

        // ── Acento secundario ────────────────────────────────────────────
        secondary: 'oklch(var(--secondary) / <alpha-value>)',
        'secondary-fg': 'oklch(var(--secondary-fg) / <alpha-value>)',
        'secondary-bg': 'oklch(var(--secondary-bg) / <alpha-value>)',

        // ── Estado. SIEMPRE el mismo significado en las 4 combinaciones ──
        success: 'oklch(var(--success) / <alpha-value>)',
        'success-bg': 'oklch(var(--success-bg) / <alpha-value>)',
        warning: 'oklch(var(--warning) / <alpha-value>)',
        'warning-bg': 'oklch(var(--warning-bg) / <alpha-value>)',
        destructive: 'oklch(var(--destructive) / <alpha-value>)',
        'destructive-bg': 'oklch(var(--destructive-bg) / <alpha-value>)',
        'destructive-fg': 'oklch(var(--destructive-fg) / <alpha-value>)',
        info: 'oklch(var(--info) / <alpha-value>)',
        'info-bg': 'oklch(var(--info-bg) / <alpha-value>)',

        // ── Datos ────────────────────────────────────────────────────────
        'chart-1': 'oklch(var(--chart-1) / <alpha-value>)',
        'chart-2': 'oklch(var(--chart-2) / <alpha-value>)',
        'chart-3': 'oklch(var(--chart-3) / <alpha-value>)',
        'chart-4': 'oklch(var(--chart-4) / <alpha-value>)',

        // ── Acento por modulo ────────────────────────────────────────────
        'acc-marcajes': 'oklch(var(--acc-marcajes) / <alpha-value>)',
        'acc-tiempo': 'oklch(var(--acc-tiempo) / <alpha-value>)',
        'acc-corte': 'oklch(var(--acc-corte) / <alpha-value>)',
        'acc-cumplimiento': 'oklch(var(--acc-cumplimiento) / <alpha-value>)',

        // ── Compatibilidad shadcn/ui ─────────────────────────────────────
        'primary-foreground': 'oklch(var(--primary-fg) / <alpha-value>)',
        'secondary-foreground': 'oklch(var(--secondary-fg) / <alpha-value>)',
        'destructive-foreground': 'oklch(var(--destructive-fg) / <alpha-value>)',
        muted: 'oklch(var(--surface) / <alpha-value>)',
        accent: 'oklch(var(--hover-bg) / <alpha-value>)',
        'accent-foreground': 'oklch(var(--fg) / <alpha-value>)',
        ring: 'oklch(var(--primary) / <alpha-value>)',
        input: 'oklch(var(--border) / <alpha-value>)',
        popover: 'oklch(var(--surface-raised) / <alpha-value>)',
        'popover-foreground': 'oklch(var(--fg) / <alpha-value>)',
        card: 'oklch(var(--surface) / <alpha-value>)',
        'card-foreground': 'oklch(var(--fg) / <alpha-value>)',
      },

      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        xs: 'calc(var(--radius) - 6px)',
      },

      fontFamily: {
        // Una sola familia de texto. La mono es para datos, no para jerarquia.
        sans: ['var(--font-plus-jakarta)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },

      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },

      animation: {
        'fade-up': 'fade-up 0.3s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
      },
    },
  },

  plugins: [tailwindcssAnimate],
};

export default config;