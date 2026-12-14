import { cn } from "@/lib/utils"

/**
 * Indicador de espera.
 *
 * Sin `'use client'`: no tiene estado ni efectos. Y sin color propio: usa
 * `currentColor`, así que se ve bien dentro de un botón primario, de una fila o
 * de un encabezado sin recibir una prop de color.
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      className={cn("h-4 w-4 animate-spin text-current", className)}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="42"
        strokeDashoffset="14"
        opacity="0.9"
      />
    </svg>
  )
}
