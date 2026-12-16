"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Columns3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TABLA } from "@/components/data-table/estilos-tabla"
import { cn } from "@/lib/utils"

export type ColumnaElegible = { id: string; etiqueta: string }

/**
 * Elegir qué columnas se ven.
 *
 * ⚠️ La selección NO se persiste: el estado vive en la página (decisión 10 de
 *    la Parte 0). Persistir por usuario exige una columna `preferencias` en
 *    `usuarios` que todavía no existe.
 *
 * ⚠️ `Escape` cierra: un panel flotante sin salida por teclado es una trampa
 *    para lector de pantalla.
 */
export function ColumnSelector({
  columnas,
  visibles,
  onCambiar,
  className,
}: {
  columnas: ColumnaElegible[]
  visibles: string[]
  onCambiar: (ids: string[]) => void
  className?: string
}) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const idPanel = useId()

  useEffect(() => {
    if (!abierto) return

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAbierto(false)
    }
    const alClicFuera = (evento: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(evento.target as Node)) {
        setAbierto(false)
      }
    }

    document.addEventListener("keydown", alTeclear)
    document.addEventListener("mousedown", alClicFuera)
    return () => {
      document.removeEventListener("keydown", alTeclear)
      document.removeEventListener("mousedown", alClicFuera)
    }
  }, [abierto])

  const alternar = (id: string) => {
    onCambiar(visibles.includes(id) ? visibles.filter((v) => v !== id) : [...visibles, id])
  }

  const todas = () => onCambiar(columnas.map((columna) => columna.id))

  return (
    <div ref={contenedor} className={cn("relative", className)}>
      <Button
        variant="outline"
        size="md"
        onClick={() => setAbierto((previo) => !previo)}
        aria-expanded={abierto}
        aria-controls={idPanel}
        className="px-3"
      >
        <Columns3 aria-hidden className="h-3.5 w-3.5" />
        Columnas
        <span className="ml-1 text-[11px] tabular-nums text-muted-foreground">
          {visibles.length}/{columnas.length}
        </span>
      </Button>

      {abierto && (
        <div
          id={idPanel}
          role="group"
          aria-label="Columnas visibles"
          className="absolute right-0 z-20 mt-1 w-60 rounded-lg border border-border bg-surface-raised p-2 shadow-lg"
        >
          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {columnas.map((columna) => (
              <label
                key={columna.id}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-hover-background"
              >
                <input
                  type="checkbox"
                  className={TABLA.casilla}
                  checked={visibles.includes(columna.id)}
                  onChange={() => alternar(columna.id)}
                />
                <span className="truncate">{columna.etiqueta}</span>
              </label>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
            <Button variant="ghost" size="sm" onClick={todas}>
              Todas
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
