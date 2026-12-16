import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * LOS CINCO TONOS DE UN ESTADO.
 *
 * ⚠️ El tono se elige por SIGNIFICADO, no por color: `exito` se ve distinto en
 *    cada paleta y en cada modo, y eso es lo correcto. Un `bg-green-500` sería
 *    ilegible en modo oscuro y no existiría en la paleta índigo.
 */
export type TonoPildora = "neutro" | "exito" | "aviso" | "peligro" | "info"

const TONOS: Record<TonoPildora, string> = {
  neutro: "border-border bg-surface-2 text-muted-foreground",
  exito: "border-success/40 bg-success-bg text-success",
  aviso: "border-warning/40 bg-warning-bg text-warning",
  peligro: "border-destructive/40 bg-destructive-bg text-destructive",
  info: "border-info/40 bg-info-bg text-info",
}

const PUNTOS: Record<TonoPildora, string> = {
  neutro: "bg-muted-foreground",
  exito: "bg-success",
  aviso: "bg-warning",
  peligro: "bg-destructive",
  info: "bg-info",
}

/**
 * El estado de una fila.
 *
 * `punto` la reduce a un punto de color, sin texto: es el mismo vocabulario que
 * usa el menú del Shell desde la 0.6, donde el espacio no da para palabras.
 */
export function Pildora({
  children,
  tono = "neutro",
  punto = false,
  title,
  className,
}: {
  children?: ReactNode
  tono?: TonoPildora
  /** Sólo el punto. El texto sigue existiendo para lectores de pantalla. */
  punto?: boolean
  title?: string
  className?: string
}) {
  if (punto) {
    return (
      <span
        className={cn("inline-flex h-2 w-2 shrink-0 rounded-full", PUNTOS[tono], className)}
        title={title}
      >
        <span className="sr-only">{children ?? title ?? "estado"}</span>
      </span>
    )
  }

  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium",
        TONOS[tono],
        className,
      )}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", PUNTOS[tono])} />
      {children}
    </span>
  )
}
