"use client"

import { cn } from "@/lib/utils"

export type OpcionFiltro = { valor: string; etiqueta: string }

/**
 * Una sola opción entre varias.
 *
 * ⚠️ `<select>` NATIVO: `@radix-ui/react-select` no está instalado y el nativo es
 *    accesible, ligero y funciona en móvil sin una línea de JavaScript.
 */
export function FiltroSelect({
  etiqueta,
  valor,
  onCambiar,
  opciones,
  placeholder = "Todos",
  className,
}: {
  etiqueta: string
  valor: string
  onCambiar: (valor: string) => void
  opciones: OpcionFiltro[]
  placeholder?: string
  className?: string
}) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </span>
      <select
        value={valor}
        onChange={(evento) => onCambiar(evento.target.value)}
        className="h-9 min-w-32 rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <option value="">{placeholder}</option>
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.etiqueta}
          </option>
        ))}
      </select>
    </label>
  )
}
