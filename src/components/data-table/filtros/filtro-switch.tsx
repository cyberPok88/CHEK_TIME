"use client"

import { cn } from "@/lib/utils"

/** Interruptor sí/no. */
export function FiltroSwitch({
  etiqueta,
  activo,
  onCambiar,
  descripcion,
  className,
}: {
  etiqueta: string
  activo: boolean
  onCambiar: (activo: boolean) => void
  descripcion?: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </span>

      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-label={etiqueta}
        onClick={() => onCambiar(!activo)}
        title={descripcion}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-2 text-sm transition-colors hover:bg-hover-background focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <span
          aria-hidden
          className={cn(
            "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors",
            activo ? "bg-primary" : "bg-surface-2",
          )}
        >
          <span
            className={cn(
              "absolute h-3 w-3 rounded-full bg-background transition-transform",
              activo ? "translate-x-3.5" : "translate-x-0.5",
            )}
          />
        </span>
        <span className={cn("text-xs", activo ? "text-foreground" : "text-muted-foreground")}>
          {activo ? "Sí" : "No"}
        </span>
      </button>
    </div>
  )
}
