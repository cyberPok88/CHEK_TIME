"use client"

import { Children, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Barra de filtros de una lista.
 *
 * ⚠️ Si no hay filtros NO se pinta: una franja vacía con borde se lee como un
 *    error de carga. Era el hueco que la Guía 0.6 dejó diferido (`FiltrosBar`),
 *    y ahora tiene consumidores reales.
 */
export function FiltrosBar({
  children,
  activos = 0,
  onLimpiar,
  className,
}: {
  children?: ReactNode
  /** Cuántos filtros están aplicados. Con 0 no se muestra «Limpiar». */
  activos?: number
  onLimpiar?: () => void
  className?: string
}) {
  if (Children.count(children) === 0) return null

  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-2 border-b border-border bg-surface-2/40 px-3 py-2 sm:px-4",
        className,
      )}
    >
      {children}

      {activos > 0 && onLimpiar && (
        <Button variant="ghost" size="sm" onClick={onLimpiar} className="ml-auto">
          Limpiar ({activos})
        </Button>
      )}
    </div>
  )
}
