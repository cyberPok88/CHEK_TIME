"use client"

import { Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Campo de búsqueda.
 *
 * ⚠️ SIN debounce a propósito: decidir cuándo preguntar es del CRUD (algunos
 *    buscan al enviar y otros al escribir). Un debounce escondido aquí
 *    sorprendería a quien no lo espera.
 */
export function FiltroBusqueda({
  valor,
  onCambiar,
  placeholder = "Buscar…",
  etiqueta = "Buscar",
  className,
}: {
  valor: string
  onCambiar: (valor: string) => void
  placeholder?: string
  etiqueta?: string
  className?: string
}) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        value={valor}
        onChange={(evento) => onCambiar(evento.target.value)}
        placeholder={placeholder}
        aria-label={etiqueta}
        className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-8 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {valor !== "" && (
        <button
          type="button"
          onClick={() => onCambiar("")}
          aria-label="Limpiar búsqueda"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <X aria-hidden className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
