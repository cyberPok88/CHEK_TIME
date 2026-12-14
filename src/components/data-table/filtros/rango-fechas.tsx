"use client"

import { cn } from "@/lib/utils"

export type RangoFechasValor = { desde: string; hasta: string }

/**
 * Desde / hasta.
 *
 * ⚠️ Las fechas son strings `YYYY-MM-DD`, NUNCA `Date`. `new Date("2026-12-13")`
 *    se interpreta como UTC y en México (UTC-6) devuelve el día anterior: es el
 *    origen del clásico «el reporte sale con un día de menos».
 *
 * ⚠️ Si el usuario invierte el rango, se arrastra la otra punta en vez de
 *    rechazarlo: es un error de tecleo frecuente, y bloquear el filtro entero
 *    por eso es peor que corregirlo.
 */
export function RangoFechas({
  desde,
  hasta,
  onCambiar,
  etiqueta = "Periodo",
  className,
}: {
  desde: string
  hasta: string
  onCambiar: (rango: RangoFechasValor) => void
  etiqueta?: string
  className?: string
}) {
  const alCambiarDesde = (valor: string) => {
    onCambiar({ desde: valor, hasta: hasta && valor > hasta ? valor : hasta })
  }

  const alCambiarHasta = (valor: string) => {
    onCambiar({ desde: desde && valor < desde ? valor : desde, hasta: valor })
  }

  const claseCampo =
    "h-9 rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"

  return (
    <fieldset className={cn("flex flex-col gap-1", className)}>
      <legend className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </legend>

      <div className="flex items-center gap-1.5">
        <input
          type="date"
          value={desde}
          max={hasta || undefined}
          onChange={(evento) => alCambiarDesde(evento.target.value)}
          aria-label={`${etiqueta}: desde`}
          className={claseCampo}
        />
        <span aria-hidden className="text-xs text-muted-foreground">
          —
        </span>
        <input
          type="date"
          value={hasta}
          min={desde || undefined}
          onChange={(evento) => alCambiarHasta(evento.target.value)}
          aria-label={`${etiqueta}: hasta`}
          className={claseCampo}
        />
      </div>
    </fieldset>
  )
}
