"use client"

import { useEffect, useState } from "react"

import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltroSwitch } from "@/components/data-table/filtros/filtro-switch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TiraPestanas, type PestanaSeccion } from "@/components/ui/tira-pestanas"
import { EditorSegmentos, type SegmentoForm } from "@/components/turnos/editor-segmentos"
import { actualizarPatronTurno, crearPatronTurno } from "@/lib/actions/turnos"
import { patronConSegmentosSchema, primerError } from "@/lib/validaciones/turnos"
import {
  CICLOS_PATRON,
  etiquetaCiclo,
  type PatronTurnoDetalle,
} from "@/types/turnos"
import { hoyEnMexico } from "@/types/empleados"

/**
 * Modal del patrón: 2 pestañas (Patrón · Segmentos). Patrón + segmentos se guardan
 * juntos; la pestaña Segmentos recibe el conjunto y el servidor hace la escritura atómica.
 *
 * ⚠️ El modo `ver` es este mismo modal en solo lectura; no hay una ficha paralela.
 * ⚠️ «Archivar» no vive aquí: es un ConfirmDialog desde la fila.
 */
type FormPatron = {
  clave: string
  nombre: string
  ciclo: string
  ancla: string
  es_activo: boolean
  segmentos: SegmentoForm[]
}

function aInputFechaHora(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ""
  const dos = (valor: number) => String(valor).padStart(2, "0")
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`
}

export function ModalPatron({
  modo,
  detalle,
  onCerrar,
  onGuardado,
}: {
  modo: "ver" | "crear" | "editar"
  detalle?: PatronTurnoDetalle
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const soloLectura = modo === "ver"
  const [tab, setTab] = useState<"patron" | "segmentos">("patron")
  const [form, setForm] = useState<FormPatron>(() =>
    detalle
      ? {
          clave: detalle.patron.clave,
          nombre: detalle.patron.nombre,
          ciclo: String(detalle.patron.ciclo_minutos),
          ancla: aInputFechaHora(detalle.patron.ancla),
          es_activo: detalle.patron.es_activo,
          segmentos: detalle.segmentos.map((segmento) => ({
            tipo: segmento.tipo,
            inicio_minuto: segmento.inicio_minuto,
            duracion_minutos: segmento.duracion_minutos,
          })),
        }
      : {
          clave: "",
          nombre: "",
          ciclo: "1440",
          ancla: `${hoyEnMexico()}T00:00`,
          es_activo: true,
          segmentos: [{ tipo: "JORNADA", inicio_minuto: 0, duracion_minutos: 480 }],
        },
  )
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const guardar = async () => {
    const parseo = patronConSegmentosSchema.safeParse({
      clave: form.clave,
      nombre: form.nombre,
      ciclo_minutos: Number(form.ciclo),
      ancla: form.ancla,
      es_activo: form.es_activo,
      segmentos: form.segmentos,
    })
    if (!parseo.success) {
      setError(primerError(parseo.error))
      if (parseo.error.issues.some((issue) => issue.path[0] === "segmentos")) setTab("segmentos")
      return
    }

    setGuardando(true)
    setError(null)
    const ancla = new Date(parseo.data.ancla)
    if (Number.isNaN(ancla.getTime())) {
      setGuardando(false)
      setError("La fecha y hora de ancla no es válida.")
      return
    }
    const datos = { ...parseo.data, ancla: ancla.toISOString() }
    const resultado =
      modo === "editar" && detalle
        ? await actualizarPatronTurno({ id: detalle.patron.id, ...datos })
        : await crearPatronTurno(datos)
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  const pestanas: PestanaSeccion[] = [
    { valor: "patron", etiqueta: "Turno" },
    { valor: "segmentos", etiqueta: "Segmentos", cuenta: form.segmentos.length },
  ]

  const titulo = modo === "crear" ? "Nuevo turno" : modo === "editar" ? "Editar turno" : "Turno"

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 sm:items-center"
      onClick={() => {
        if (!guardando) onCerrar()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-patron-titulo"
        className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-3xl overflow-y-auto rounded-lg border border-border bg-surface-raised shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-5 py-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Tiempo · Turnos
          </span>
          <h2 id="modal-patron-titulo" className="text-base font-semibold">
            {titulo}
          </h2>
        </div>

        <TiraPestanas
          pestanas={pestanas}
          valor={tab}
          onCambiar={(valor) => setTab(valor === "segmentos" ? "segmentos" : "patron")}
          etiqueta="Pestañas del turno"
        />

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`pestana-${tab}`} className="p-5">
          {tab === "patron" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Clave *
                </span>
                <Input
                  value={form.clave}
                  onChange={(evento) => setForm({ ...form, clave: evento.target.value })}
                  disabled={soloLectura}
                  placeholder="matutino-05"
                />
                <span className="text-[11px] text-muted-foreground">
                  Minúsculas; única por empresa (se normaliza al guardar).
                </span>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Nombre *
                </span>
                <Input
                  value={form.nombre}
                  onChange={(evento) => setForm({ ...form, nombre: evento.target.value })}
                  disabled={soloLectura}
                  placeholder="Matutino 05:00–14:00"
                />
              </label>

              {soloLectura ? (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Ciclo
                  </span>
                  <span className="flex h-9 items-center text-sm">
                    {etiquetaCiclo(Number(form.ciclo))}
                  </span>
                </div>
              ) : (
                <FiltroSelect
                  etiqueta="Ciclo *"
                  valor={form.ciclo}
                  onCambiar={(valor) => setForm({ ...form, ciclo: valor })}
                  opciones={CICLOS_PATRON.map((ciclo) => ({
                    valor: String(ciclo.valor),
                    etiqueta: `${ciclo.etiqueta} (${ciclo.valor} min)`,
                  }))}
                  placeholder="Elige…"
                />
              )}

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Ancla *
                </span>
                <Input
                  type="datetime-local"
                  value={form.ancla}
                  onChange={(evento) => setForm({ ...form, ancla: evento.target.value })}
                  disabled={soloLectura}
                />
                <span className="text-[11px] text-muted-foreground">
                  Instante de referencia del ciclo; default hoy 00:00.
                </span>
              </label>

              <div className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Estado
                </span>
                {soloLectura ? (
                  <span className="text-sm">{form.es_activo ? "Activo" : "Inactivo"}</span>
                ) : (
                  <FiltroSwitch
                    etiqueta="Estado"
                    activo={form.es_activo}
                    onCambiar={(esActivo) => setForm({ ...form, es_activo: esActivo })}
                    descripcion="Un turno inactivo no se ofrece para nuevas asignaciones."
                  />
                )}
                <span className="text-[11px] text-muted-foreground">
                  Inactivo no se ofrece para nuevas asignaciones. No es lo mismo que archivado: el
                  archivado se hace desde la fila.
                </span>
              </div>

              <p className="rounded-md border border-info/40 bg-info-bg px-3 py-2 text-xs leading-relaxed text-info sm:col-span-2">
                <b>Guardado atómico.</b> Turno y segmentos se escriben juntos; si un segmento falla,
                el turno no se guarda a medias.
              </p>
            </div>
          ) : (
            <EditorSegmentos
              segmentos={form.segmentos}
              onCambiar={(segmentos) => setForm({ ...form, segmentos })}
              cicloMinutos={Number(form.ciclo) || 1440}
              soloLectura={soloLectura}
            />
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          {soloLectura ? (
            <Button variant="ghost" size="sm" onClick={onCerrar}>
              Cerrar
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={onCerrar} disabled={guardando}>
                Cancelar
              </Button>
              <Button size="sm" onClick={() => void guardar()} disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar turno"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
