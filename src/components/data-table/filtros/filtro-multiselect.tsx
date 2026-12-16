"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TABLA } from "@/components/data-table/estilos-tabla"
import { cn } from "@/lib/utils"
import type { OpcionFiltro } from "@/components/data-table/filtros/filtro-select"

/**
 * Varias opciones a la vez, en un panel.
 *
 * Con 8 tipos de marcaje o 12 tablas auditadas, las casillas sueltas en la barra
 * ocuparían más que la tabla.
 */
export function FiltroMultiselect({
  etiqueta,
  valores,
  onCambiar,
  opciones,
  className,
}: {
  etiqueta: string
  valores: string[]
  onCambiar: (valores: string[]) => void
  opciones: OpcionFiltro[]
  className?: string
}) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)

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

  const alternar = (valor: string) => {
    onCambiar(valores.includes(valor) ? valores.filter((v) => v !== valor) : [...valores, valor])
  }

  return (
    <div ref={contenedor} className={cn("relative flex flex-col gap-1", className)}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </span>

      <Button
        variant="outline"
        size="md"
        onClick={() => setAbierto((previo) => !previo)}
        aria-expanded={abierto}
        className="min-w-32 justify-between px-3 font-normal"
      >
        <span className="truncate">
          {valores.length === 0 ? "Todos" : `${valores.length} seleccionados`}
        </span>
        <ChevronDown
          aria-hidden
          className={cn("ml-2 h-3.5 w-3.5 opacity-60 transition-transform", abierto && "rotate-180")}
        />
      </Button>

      {abierto && (
        <div
          role="group"
          aria-label={etiqueta}
          className="absolute left-0 top-full z-20 mt-1 w-60 rounded-lg border border-border bg-surface-raised p-2 shadow-lg"
        >
          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {opciones.map((opcion) => (
              <label
                key={opcion.valor}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-hover-background"
              >
                <input
                  type="checkbox"
                  className={TABLA.casilla}
                  checked={valores.includes(opcion.valor)}
                  onChange={() => alternar(opcion.valor)}
                />
                <span className="truncate">{opcion.etiqueta}</span>
              </label>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
            <Button variant="ghost" size="sm" onClick={() => onCambiar([])}>
              Ninguno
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
