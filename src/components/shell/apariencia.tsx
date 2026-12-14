"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Palette } from "lucide-react"
import { ThemeSwitcher } from "@/components/theme-switcher"

/**
 * Desplegable de apariencia.
 *
 * NO declara paletas ni modos: monta el control de la 0.1, que es el dueño del
 * tema. Su tarjeta ya trae fondo, borde y ancho de panel, así que aquí sólo se
 * posiciona.
 */
export function Apariencia() {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const ruta = usePathname()

  // Al navegar, el panel se cierra: quedaría tapando la pantalla de destino.
  useEffect(() => {
    setAbierto(false)
  }, [ruta])

  useEffect(() => {
    if (!abierto) return

    const alClicFuera = (evento: MouseEvent) => {
      if (caja.current && !caja.current.contains(evento.target as Node)) setAbierto(false)
    }
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAbierto(false)
    }

    document.addEventListener("mousedown", alClicFuera)
    document.addEventListener("keydown", alEscape)
    return () => {
      document.removeEventListener("mousedown", alClicFuera)
      document.removeEventListener("keydown", alEscape)
    }
  }, [abierto])

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        aria-expanded={abierto}
        aria-label="Apariencia"
        title="Apariencia"
        className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover-background hover:text-foreground"
      >
        <Palette aria-hidden className="h-4 w-4" />
      </button>

      {abierto && (
        <div className="absolute right-0 top-full z-50 mt-2">
          <ThemeSwitcher />
        </div>
      )}
    </div>
  )
}
