"use client"

import { cn } from "@/lib/utils"
import type { OpcionFiltro } from "@/components/data-table/filtros/filtro-select"

/**
 * Una vista entre 2 y 4.
 *
 * Con tres opciones, abrir un desplegable cuesta más que verlas: el segmentado
 * muestra el estado actual y las alternativas al mismo tiempo.
 */
export function SegmentedControl({
  valor,
  onCambiar,
  opciones,
  etiqueta,
  className,
}: {
  valor: string
  onCambiar: (valor: string) => void
  opciones: OpcionFiltro[]
  etiqueta: string
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn("flex flex-col gap-1", className)}>
      <span aria-hidden className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </span>

      <div className="inline-flex h-9 items-center rounded-md border border-border bg-surface p-0.5">
        {opciones.map((opcion) => {
          const activa = opcion.valor === valor

          return (
            <button
              key={opcion.valor}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => onCambiar(opcion.valor)}
              className={cn(
                "inline-flex h-7 items-center rounded px-3 text-xs transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                activa
                  ? "bg-primary text-primary-fg"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {opcion.etiqueta}
            </button>
          )
        })}
      </div>
    </div>
  )
}
