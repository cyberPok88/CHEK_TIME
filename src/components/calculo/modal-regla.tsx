"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { cambiarEstadoRegla, crearReglaCalculo } from "@/lib/actions/calculo"
import { primerError, reglaCalculoSchema } from "@/lib/validaciones/calculo"
import type { ReglaCalculo } from "@/types/calculo"

const PESTANAS: PestanaSeccion[] = [
  { valor: "vigencia", etiqueta: "Vigencia" },
  { valor: "calculo", etiqueta: "Cálculo" },
]

type ModoRegla = "ver" | "versionar" | "crear"

type FormRegla = {
  id_centro: string
  vigente_desde: string
  vigente_hasta: string
  es_activa: boolean
  descuento_desde: "inicio_programado" | "umbral"
  tnt_habilitado: boolean
  tnt_minutos_umbral: string
  tnt_factor: string
  redondeo_minutos: string
  tolerancia_entrada_min: string
  tolerancia_salida_min: string
  minutos_comida: string
  tratamiento_festivo: "no_laborable" | "laborable" | "descanso_obligatorio"
}

function siguienteDia(fecha: string): string {
  const base = new Date(`${fecha}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return ""
  return new Date(base.getTime() + 86400000).toISOString().slice(0, 10)
}

function inicial(regla: ReglaCalculo | null): FormRegla {
  if (regla) {
    return {
      id_centro: regla.id_centro ?? "",
      vigente_desde: regla.vigente_hasta ? siguienteDia(regla.vigente_hasta) : "",
      vigente_hasta: "",
      es_activa: regla.es_activa,
      descuento_desde: regla.descuento_desde,
      tnt_habilitado: regla.tnt_habilitado,
      tnt_minutos_umbral: regla.tnt_minutos_umbral === null ? "" : String(regla.tnt_minutos_umbral),
      tnt_factor: regla.tnt_factor === null ? "" : String(regla.tnt_factor),
      redondeo_minutos: String(regla.redondeo_minutos),
      tolerancia_entrada_min: regla.tolerancia_entrada_min === null ? "" : String(regla.tolerancia_entrada_min),
      tolerancia_salida_min: regla.tolerancia_salida_min === null ? "" : String(regla.tolerancia_salida_min),
      minutos_comida: regla.minutos_comida === null ? "" : String(regla.minutos_comida),
      tratamiento_festivo: regla.tratamiento_festivo,
    }
  }
  return {
    id_centro: "",
    vigente_desde: "",
    vigente_hasta: "",
    es_activa: true,
    descuento_desde: "inicio_programado",
    tnt_habilitado: false,
    tnt_minutos_umbral: "",
    tnt_factor: "",
    redondeo_minutos: "0",
    tolerancia_entrada_min: "",
    tolerancia_salida_min: "",
    minutos_comida: "",
    tratamiento_festivo: "no_laborable",
  }
}

export function ModalRegla({
  modo,
  regla,
  reglas,
  centros,
  onCerrar,
  onGuardada,
  onCambioEstado,
}: {
  modo: ModoRegla
  regla: ReglaCalculo | null
  reglas: ReglaCalculo[]
  centros: { id: string; nombre: string }[]
  onCerrar: () => void
  onGuardada: () => void
  onCambioEstado: () => void
}) {
  const [pestana, setPestana] = useState("vigencia")
  const [form, setForm] = useState<FormRegla>(() => inicial(regla))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => { if (evento.key === "Escape" && !guardando) onCerrar() }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const esLectura = modo === "ver"
  const ambito = regla ? (regla.id_centro ?? "") : form.id_centro
  const versionSiguiente = useMemo(() => {
    const versiones = reglas.filter((fila) => (fila.id_centro ?? "") === ambito).map((fila) => fila.version)
    return Math.max(0, ...versiones) + 1
  }, [ambito, reglas])
  const versionMostrada = esLectura ? regla?.version ?? 0 : versionSiguiente

  const guardar = async () => {
    const entrada = {
      id_centro: form.id_centro || null,
      version: versionSiguiente,
      vigente_desde: form.vigente_desde,
      vigente_hasta: form.vigente_hasta || null,
      es_activa: form.es_activa,
      descuento_desde: form.descuento_desde,
      tnt_habilitado: form.tnt_habilitado,
      tnt_minutos_umbral: form.tnt_habilitado && form.tnt_minutos_umbral !== "" ? Number(form.tnt_minutos_umbral) : null,
      tnt_factor: form.tnt_habilitado && form.tnt_factor !== "" ? Number(form.tnt_factor) : null,
      redondeo_minutos: Number(form.redondeo_minutos || 0),
      tolerancia_entrada_min: form.tolerancia_entrada_min === "" ? null : Number(form.tolerancia_entrada_min),
      tolerancia_salida_min: form.tolerancia_salida_min === "" ? null : Number(form.tolerancia_salida_min),
      minutos_comida: form.minutos_comida === "" ? null : Number(form.minutos_comida),
      tratamiento_festivo: form.tratamiento_festivo,
    }
    const parseo = reglaCalculoSchema.safeParse(entrada)
    if (!parseo.success) { setError(primerError(parseo.error)); return }
    setGuardando(true)
    const resultado = await crearReglaCalculo(entrada)
    setGuardando(false)
    if (!resultado.ok) { setError(resultado.error); return }
    toast.success(resultado.aviso)
    onGuardada()
  }

  const cambiarEstado = async () => {
    if (!regla) return
    setGuardando(true)
    const resultado = await cambiarEstadoRegla({ id: regla.id })
    setGuardando(false)
    if (!resultado.ok) { setError(resultado.error); return }
    toast.success(resultado.aviso)
    onCambioEstado()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Regla de cálculo">
      <div className="mt-6 w-full max-w-3xl rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {modo === "ver" ? "Regla publicada" : modo === "versionar" ? "Nueva versión" : "Nueva regla"}
            </p>
            <h2 className="text-[15px] font-bold">
              Regla de cálculo <span className="ml-2 align-middle text-[11px] font-medium text-muted-foreground">v{versionMostrada}</span>
            </h2>
          </div>
          <button type="button" className="text-muted-foreground hover:text-foreground" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <TiraPestanas pestanas={PESTANAS} valor={pestana} onCambiar={setPestana} etiqueta="Secciones de la regla" />
        <div className="max-h-[65vh] overflow-y-auto p-4">
          {error ? <p className="mb-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive" role="alert">{error}</p> : null}
          {modo === "versionar" && regla && !regla.vigente_hasta ? (
            <p className="mb-3 rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[12px] text-muted-foreground">
              La versión base no tiene fecha de fin. La vigencia no puede traslaparse y la versión publicada es inmutable: una nueva versión solo se puede crear después de cerrar la vigencia de la base; si la base está abierta, no se puede insertar una nueva sin traslape.
            </p>
          ) : null}
          {pestana === "vigencia" ? (
            <div className="flex flex-col gap-3">
              {esLectura ? (
                <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                  <p><strong>Ámbito:</strong> {regla?.centro_nombre ?? "Empresa"}</p>
                  <p><strong>Versión:</strong> v{regla?.version ?? "—"}</p>
                  <p><strong>Desde:</strong> {regla?.vigente_desde ?? "—"}</p>
                  <p><strong>Hasta:</strong> {regla?.vigente_hasta ?? "abierta"}</p>
                  <p><strong>Estado:</strong> <Pildora tono={regla?.es_activa ? "exito" : "neutro"}>{regla?.es_activa ? "Activa" : "Inactiva"}</Pildora></p>
                </div>
              ) : (
                <>
                  <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                    Centro
                    <select className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]" value={form.id_centro} disabled={modo === "versionar"} onChange={(evento) => setForm({ ...form, id_centro: evento.target.value })}>
                      <option value="">Empresa (todas)</option>
                      {centros.map((centro) => <option key={centro.id} value={centro.id}>{centro.nombre}</option>)}
                    </select>
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Vigente desde
                      <Input type="date" value={form.vigente_desde} onChange={(evento) => setForm({ ...form, vigente_desde: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Vigente hasta (opcional)
                      <Input type="date" value={form.vigente_hasta} onChange={(evento) => setForm({ ...form, vigente_hasta: evento.target.value })} />
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-[12.5px]">
                    <input type="checkbox" checked={form.es_activa} onChange={(evento) => setForm({ ...form, es_activa: evento.target.checked })} />
                    Regla activa
                  </label>
                </>
              )}
            </div>
          ) : null}
          {pestana === "calculo" ? (
            <div className="flex flex-col gap-3">
              {esLectura ? (
                <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                  <p><strong>Descuento:</strong> {regla?.descuento_desde === "umbral" ? "Desde umbral" : "Desde inicio programado"}</p>
                  <p><strong>Festivo:</strong> {regla?.tratamiento_festivo}</p>
                  <p><strong>TNT:</strong> {regla?.tnt_habilitado ? `Sí · ${regla.tnt_minutos_umbral ?? "—"} min · x${regla.tnt_factor ?? "—"}` : "No"}</p>
                  <p><strong>Redondeo:</strong> {regla?.redondeo_minutos ?? 0} min</p>
                  <p><strong>Tolerancia entrada:</strong> {regla?.tolerancia_entrada_min ?? "—"} min</p>
                  <p><strong>Tolerancia salida:</strong> {regla?.tolerancia_salida_min ?? "—"} min</p>
                  <p><strong>Comida:</strong> {regla?.minutos_comida ?? "—"} min</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Descuento
                      <select className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]" value={form.descuento_desde} onChange={(evento) => setForm({ ...form, descuento_desde: evento.target.value as FormRegla["descuento_desde"] })}>
                        <option value="inicio_programado">Desde inicio programado</option>
                        <option value="umbral">Desde umbral</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Tratamiento de festivo
                      <select className="h-9 rounded-md border border-border bg-background px-2 text-[12.5px]" value={form.tratamiento_festivo} onChange={(evento) => setForm({ ...form, tratamiento_festivo: evento.target.value as FormRegla["tratamiento_festivo"] })}>
                        <option value="no_laborable">No laborable</option>
                        <option value="laborable">Laborable</option>
                        <option value="descanso_obligatorio">Descanso obligatorio</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-[12.5px]">
                    <input type="checkbox" checked={form.tnt_habilitado} onChange={(evento) => setForm({ ...form, tnt_habilitado: evento.target.checked })} />
                    Habilitar TNT
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Umbral TNT (min)
                      <Input type="number" min={0} value={form.tnt_minutos_umbral} disabled={!form.tnt_habilitado} onChange={(evento) => setForm({ ...form, tnt_minutos_umbral: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Factor TNT
                      <Input type="number" min={0} step="0.01" value={form.tnt_factor} disabled={!form.tnt_habilitado} onChange={(evento) => setForm({ ...form, tnt_factor: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Redondeo (min)
                      <Input type="number" min={0} max={1440} value={form.redondeo_minutos} onChange={(evento) => setForm({ ...form, redondeo_minutos: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Comida (min)
                      <Input type="number" min={0} value={form.minutos_comida} onChange={(evento) => setForm({ ...form, minutos_comida: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Tolerancia entrada (min)
                      <Input type="number" min={0} value={form.tolerancia_entrada_min} onChange={(evento) => setForm({ ...form, tolerancia_entrada_min: evento.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                      Tolerancia salida (min)
                      <Input type="number" min={0} value={form.tolerancia_salida_min} onChange={(evento) => setForm({ ...form, tolerancia_salida_min: evento.target.value })} />
                    </label>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <span className="text-[11.5px] text-muted-foreground">
            {esLectura ? "Versión publicada · inmutable salvo es_activa" : modo === "versionar" ? "La versión publicada no se edita: se inserta una nueva" : "Se inserta una nueva versión"}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onCerrar} disabled={guardando}>{esLectura ? "Cerrar" : "Cancelar"}</Button>
            {esLectura && regla ? (
              <Button size="sm" variant={regla.es_activa ? "outline" : "default"} onClick={() => void cambiarEstado()} disabled={guardando}>
                {regla.es_activa ? "Desactivar" : "Activar"}
              </Button>
            ) : null}
            {!esLectura ? <Button size="sm" onClick={() => void guardar()} disabled={guardando}>{guardando ? "Guardando…" : modo === "versionar" ? "Crear versión" : "Crear regla"}</Button> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
