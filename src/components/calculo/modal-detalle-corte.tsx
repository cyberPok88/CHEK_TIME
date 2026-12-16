"use client"

import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { TablaDetalleCorte } from "@/components/calculo/tabla-detalle-corte"
import { TablaPercepciones } from "@/components/calculo/tabla-percepciones"
import { TablaRemanentes } from "@/components/calculo/tabla-remanentes"
import { obtenerDetalleCorte, previsualizarCorte } from "@/lib/actions/calculo"
import { etiquetaEstadoCorte, type CorteExpediente, type CorteLista, type PreviewCorte } from "@/types/calculo"

const PESTANAS: PestanaSeccion[] = [
  { valor: "resumen", etiqueta: "Resumen" },
  { valor: "detalle", etiqueta: "Detalle" },
  { valor: "percepciones", etiqueta: "Percepciones" },
  { valor: "remanentes", etiqueta: "Remanentes" },
]

export function ModalDetalleCorte({
  corte,
  onCerrar,
  onCerrarCorte,
}: {
  corte: CorteLista
  onCerrar: () => void
  onCerrarCorte: (preview: PreviewCorte) => void
}) {
  const esPreview = corte.estado === "abierto"
  const [pestana, setPestana] = useState("resumen")
  const [preview, setPreview] = useState<PreviewCorte | null>(null)
  const [expediente, setExpediente] = useState<CorteExpediente | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    void (async () => {
      setCargando(true)
      setError(null)
      const resultado = esPreview ? await previsualizarCorte(corte.id) : await obtenerDetalleCorte(corte.id)
      if (!vigente) return
      setCargando(false)
      if (!resultado.ok) { setError(resultado.error); return }
      if (esPreview) setPreview(resultado.data as PreviewCorte)
      else setExpediente(resultado.data as CorteExpediente)
    })()
    return () => { vigente = false }
  }, [corte.id, esPreview])

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => { if (evento.key === "Escape" && !cargando) onCerrar() }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [cargando, onCerrar])

  const regla = preview?.regla
  const filasDetalle = preview?.detalle ?? expediente?.detalle ?? []
  const filasPercepciones = preview?.percepciones ?? expediente?.percepciones ?? []
  const filasRemanentes = esPreview ? [] : expediente?.remanentes ?? []
  const conteo = useMemo(
    () => `${filasDetalle.length} filas · ${filasPercepciones.length} percepciones`,
    [filasDetalle.length, filasPercepciones.length],
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Expediente del corte">
      <div className="mt-6 w-full max-w-5xl rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{corte.periodo_inicio} → {corte.periodo_fin}</p>
            <h2 className="text-[15px] font-bold">Expediente del corte <span className="ml-2 align-middle text-[11px] font-medium text-muted-foreground">{etiquetaEstadoCorte(corte.estado)}</span></h2>
          </div>
          <button type="button" className="text-muted-foreground hover:text-foreground" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <TiraPestanas pestanas={PESTANAS} valor={pestana} onCambiar={setPestana} etiqueta="Secciones del corte" />
        <div className="max-h-[65vh] overflow-y-auto p-4">
          {cargando ? <p className="text-[13px] text-muted-foreground">{esPreview ? "Calculando preview…" : "Cargando expediente…"}</p> : null}
          {error ? <p className="rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive" role="alert">{error}</p> : null}
          {preview && pestana === "resumen" ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2"><strong>{conteo}</strong></p>
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2">Regla: {regla ? `v${regla.version} · ${regla.descuento_desde === "inicio_programado" ? "desde inicio programado" : "desde umbral"}` : "—"}</p>
              </div>
              <p className="text-[12.5px] text-muted-foreground">El corte sigue <strong>abierto</strong>. Este cálculo es un <strong>preview</strong> y no escribe detalle ni percepciones; al cerrar se persiste y se sella con folio y huella.</p>
              {preview.limitaciones.length > 0 ? (
                <ul className="list-disc space-y-1 rounded-md border border-warning/40 bg-warning-bg/40 px-5 py-2 text-[12px] text-muted-foreground">
                  {preview.limitaciones.map((l) => <li key={l}>{l}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
          {expediente && !esPreview && pestana === "resumen" ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2"><strong>{conteo}</strong></p>
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2">Folio: {expediente.corte.folio ?? "—"} · Huella: {expediente.corte.huella ? `${expediente.corte.huella.slice(0, 12)}…` : "—"}</p>
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2">Cerrado: {expediente.corte.cerrado_en ? new Date(expediente.corte.cerrado_en).toLocaleString("es-MX") : "—"}</p>
                <p className="rounded-md border border-border bg-surface-2 px-3 py-2">Remanentes: {expediente.remanentes.length}</p>
              </div>
              <p className="text-[12.5px] text-muted-foreground">
                {expediente.corte.estado === "cerrado"
                  ? "Corte cerrado: el detalle y las percepciones quedaron sellados. No se recalcula ni se edita; para corregir se anula y se generan remanentes."
                  : "Corte anulado: estado terminal. No se reabre ni se reescribe su detalle; los remanentes quedaron para el siguiente periodo."}
              </p>
            </div>
          ) : null}
          {pestana === "detalle" ? <TablaDetalleCorte filas={filasDetalle} /> : null}
          {pestana === "percepciones" ? <TablaPercepciones filas={filasPercepciones} /> : null}
          {pestana === "remanentes" ? (
            <>
              <TablaRemanentes filas={filasRemanentes} />
              <p className="mt-2 text-[12px] text-muted-foreground">
                {esPreview ? "Un corte abierto no tiene remanentes; nacen al anular un corte cerrado." : "Remanentes generados por la anulación de este corte."}
              </p>
            </>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <span className="text-[11.5px] text-muted-foreground">{esPreview ? "Preview sin persistir" : "Solo lectura · expediente sellado"}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onCerrar} disabled={cargando}>{esPreview ? "Cancelar" : "Cerrar"}</Button>
            {esPreview ? <Button size="sm" onClick={() => { if (preview) onCerrarCorte(preview) }} disabled={!preview || cargando}>Cerrar periodo</Button> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
