"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Check, Monitor, Moon, Palette, Sun } from "lucide-react"
import { cn } from "@/lib/utils"
import { CLAVE_PALETA, PALETAS, type PaletaOption } from "@/lib/config/tema"

type ModoId = "light" | "system" | "dark"

const MODOS_UI: { id: ModoId; label: string; icon: React.ReactNode }[] = [
  { id: "light",  label: "Claro",   icon: <Sun className="h-4 w-4" /> },
  { id: "system", label: "Sistema", icon: <Monitor className="h-4 w-4" /> },
  { id: "dark",   label: "Oscuro",  icon: <Moon className="h-4 w-4" /> },
]

/**
 * ThemeSwitcher — selector de los DOS ejes.
 *
 * Componente de verificación visual de la Guía 0.1. En la Guía 0.6 se
 * reemplaza por el control integrado en el topbar del shell, con persistencia
 * en base de datos.
 */
export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  // Inicialización perezosa: lee localStorage en el primer render del cliente
  // sin provocar setState dentro de un efecto.
  const [paletaActiva, setPaletaActiva] = React.useState<string>(() => {
    if (typeof window === "undefined") return "petroleo"
    return localStorage.getItem(CLAVE_PALETA) ?? "petroleo"
  })

  // Hidratación segura: distingue cliente de servidor sin parpadeo.
  const isClient = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  // Sincroniza SOLO el eje paleta. El modo lo escribe next-themes.
  React.useEffect(() => {
    const paleta = PALETAS.find((p) => p.id === paletaActiva)
    if (paleta?.dataPaleta) {
      document.documentElement.setAttribute("data-paleta", paleta.dataPaleta)
    } else {
      document.documentElement.removeAttribute("data-paleta")
    }
  }, [paletaActiva])

  if (!isClient) {
    return <div className="w-72 h-44 rounded-xl bg-surface animate-pulse" />
  }

  const elegirPaleta = (paleta: PaletaOption) => {
    setPaletaActiva(paleta.id)
    localStorage.setItem(CLAVE_PALETA, paleta.id)
  }

  return (
    <div className={cn("flex flex-col gap-4 p-4 rounded-xl border w-72", "bg-surface border-border")}>
      {/* ─── Eje MODO ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          <Monitor className="h-3.5 w-3.5" />
          Modo
        </span>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-hover-background">
          {MODOS_UI.map((modo) => (
            <button
              key={modo.id}
              onClick={() => setTheme(modo.id)}
              title={modo.label}
              type="button"
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md",
                "text-xs font-medium transition-all duration-150",
                theme === modo.id
                  ? "bg-surface shadow-sm text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {modo.icon}
              <span>{modo.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ─── Eje PALETA ───────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          <Palette className="h-3.5 w-3.5" />
          Paleta
        </span>
        <div className="flex flex-col gap-1">
          {PALETAS.map((paleta) => (
            <button
              key={paleta.id}
              onClick={() => elegirPaleta(paleta)}
              type="button"
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium",
                "transition-all duration-150 text-left",
                paletaActiva === paleta.id
                  ? "bg-surface-raised border border-border text-foreground"
                  : "border border-transparent text-muted-foreground hover:bg-hover-background",
              )}
            >
              {/* El punto es hex fijo a propósito: identifica SU paleta aunque esté inactiva */}
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/10"
                style={{ backgroundColor: paleta.dotColor }}
              />
              <span className="flex-1">{paleta.label}</span>
              {paletaActiva === paleta.id && <Check className="h-3.5 w-3.5 text-primary" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}