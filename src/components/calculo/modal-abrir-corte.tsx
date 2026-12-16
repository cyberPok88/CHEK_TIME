"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { abrirCorte } from "@/lib/actions/calculo"
import { abrirCorteSchema, primerError } from "@/lib/validaciones/calculo"
import type { PeriodoSugerido } from "@/types/calculo"

export function ModalAbrirCorte({
  periodoSugerido,
  onCerrar,
  onAbierto,
}: {
  periodoSugerido: PeriodoSugerido
  onCerrar: () => void
  onAbierto: (aviso: string) => void
}) {
  const [inicio, setInicio] = useState(periodoSugerido.inicio)
  const [fin, setFin] = useState(periodoSugerido.fin)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => { if (evento.key === "Escape" && !guardando) onCerrar() }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const abrir = async () => {
    const parseo = abrirCorteSchema.safeParse({ periodo_inicio: inicio, periodo_fin: fin })
    if (!parseo.success) { setError(primerError(parseo.error)); return }
    setGuardando(true)
    setError(null)
    const resultado = await abrirCorte(parseo.data)
    setGuardando(false)
    if (!resultado.ok) { setError(resultado.error); return }
    onAbierto(resultado.aviso)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Abrir corte">
      <div className="w-full max-w-lg rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Abrir corte</p>
            <h2 className="text-[15px] font-bold">Periodo del corte</h2>
          </div>
          <button type="button" className="text-muted-foreground hover:text-foreground" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <div className="flex flex-col gap-3 px-4 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
              Periodo inicio
              <Input type="date" className="h-9" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
              Periodo fin
              <Input type="date" className="h-9" value={fin} onChange={(e) => setFin(e.target.value)} />
            </label>
          </div>
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
            Periodicidad de la empresa: <strong>{periodoSugerido.periodo_nomina}</strong>. El corte se crea en <strong>abierto</strong>; el cálculo es preview y el cierre persiste el detalle. No se permiten periodos que se traslapen.
          </p>
          {error ? <p className="text-[12.5px] text-destructive" role="alert">{error}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <Button variant="outline" size="sm" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button size="sm" onClick={() => void abrir()} disabled={guardando}>{guardando ? "Abriendo…" : "Abrir corte"}</Button>
        </div>
      </div>
    </div>
  )
}
