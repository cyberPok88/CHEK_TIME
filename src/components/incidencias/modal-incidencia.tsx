"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { actualizarIncidencia, crearIncidencia, resolverIncidencia } from "@/lib/actions/incidencias"
import {
  incidenciaEdicionSchema,
  incidenciaSchema,
  primerError,
} from "@/lib/validaciones/incidencias"
import {
  TIPOS_INCIDENCIA,
  esTipoConGoce,
  etiquetaEstadoIncidencia,
  fechaHoraCorta,
  hoyCorto,
  type AccionResolucion,
  type EmpleadoOpcion,
  type IncidenciaFila,
  type MotivoOpcion,
  type PermisosIncidencias,
} from "@/types/incidencias"

const SELECT =
  "h-9 w-full rounded-md border border-border bg-surface px-2 text-[12.5px] text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"

type Modo = "crear" | "editar" | "ver"

/**
 * Modal de incidencia: alta, edición y resolución.
 *
 * ⚠️ La incidencia resuelta es inmutable: el modo ver/resolver no ofrece
 *    «Guardar»; el trigger y la RLS también lo bloquean.
 * ⚠️ `con_goce` solo se ofrece para los 3 tipos que lo admiten; si no, se envía
 *    false. El motivo es obligatorio siempre.
 */
export function ModalIncidencia({
  modo,
  incidencia,
  empleados,
  motivos,
  permisos,
  onCerrar,
  onGuardada,
}: {
  modo: Modo
  incidencia: IncidenciaFila | null
  empleados: EmpleadoOpcion[]
  motivos: MotivoOpcion[]
  permisos: PermisosIncidencias
  onCerrar: () => void
  onGuardada: (aviso: string) => void
}) {
  const esLectura = modo === "ver"
  const [form, setForm] = useState(() => ({
    id_empleado: incidencia?.id_empleado ?? empleados[0]?.id ?? "",
    tipo: incidencia?.tipo ?? ("PERMISO" as const),
    fecha_inicio: incidencia?.fecha_inicio ?? hoyCorto(),
    fecha_fin: incidencia?.fecha_fin ?? hoyCorto(),
    dia_completo: incidencia?.dia_completo ?? true,
    motivo: incidencia?.motivo ?? "",
    id_motivo: incidencia?.id_motivo ?? "",
    con_goce: incidencia?.con_goce ?? true,
  }))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<AccionResolucion | null>(null)

  const motivosDisponibles = useMemo(
    () => motivos.filter((motivo) => !motivo.es_archivado || motivo.id === form.id_motivo),
    [motivos, form.id_motivo],
  )

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando && !confirmar) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, confirmar, onCerrar])

  const empleado = empleados.find((fila) => fila.id === form.id_empleado)
  const zona = empleado?.zona_horaria ?? "America/Mexico_City"
  const puedeResolver =
    modo !== "crear" && incidencia?.estado === "registrada" && permisos.aprobar

  const guardar = async () => {
    const base = {
      ...form,
      id_motivo: form.id_motivo || null,
      con_goce: esTipoConGoce(form.tipo) ? form.con_goce : false,
    }
    const parseo =
      modo === "crear"
        ? incidenciaSchema.safeParse(base)
        : incidenciaEdicionSchema.safeParse({ ...base, id: incidencia?.id })
    if (!parseo.success) {
      setError(primerError(parseo.error))
      return
    }
    setGuardando(true)
    setError(null)
    const resultado =
      modo === "crear" ? await crearIncidencia(parseo.data) : await actualizarIncidencia(parseo.data)
    setGuardando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    toast.success(resultado.aviso)
    onGuardada(resultado.aviso)
  }

  const resolver = async () => {
    if (!incidencia || !confirmar) return
    setGuardando(true)
    setError(null)
    const resultado = await resolverIncidencia({ id: incidencia.id, accion: confirmar })
    setGuardando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      setConfirmar(null)
      return
    }
    setConfirmar(null)
    toast.success(resultado.aviso)
    onGuardada(resultado.aviso)
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Incidencia"
        onClick={() => {
          if (!guardando && !confirmar) onCerrar()
        }}
      >
        <div
          className="mt-6 w-full max-w-3xl rounded-lg border border-border bg-background shadow-xl"
          onClick={(evento) => evento.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {modo === "crear" ? "Incidencias · /dashboard/incidencias" : "Incidencia"}
              </p>
              <h2 className="truncate text-[15px] font-bold">
                {modo === "crear"
                  ? "Nueva incidencia"
                  : `${incidencia?.empleado ?? "—"} · ${incidencia?.numero_empleado ?? "—"}`}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {incidencia ? (
                <Pildora tono={incidencia.estado === "aprobada" ? "exito" : incidencia.estado === "rechazada" ? "peligro" : "aviso"}>
                  {etiquetaEstadoIncidencia(incidencia.estado)}
                </Pildora>
              ) : null}
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={onCerrar}
                aria-label="Cerrar"
                disabled={guardando}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="max-h-[65vh] overflow-y-auto p-4">
            {error ? (
              <p className="mb-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-[12.5px] text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Datos
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Empleado
                <select
                  className={SELECT}
                  value={form.id_empleado}
                  disabled={esLectura || guardando}
                  onChange={(evento) => setForm({ ...form, id_empleado: evento.target.value })}
                >
                  {empleados.length === 0 ? <option value="">Sin empleados visibles</option> : null}
                  {empleados.map((fila) => (
                    <option key={fila.id} value={fila.id}>
                      {fila.numero_empleado} · {fila.nombre_completo}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Tipo
                <select
                  className={SELECT}
                  value={form.tipo}
                  disabled={esLectura || guardando}
                  onChange={(evento) => {
                    const tipo = evento.target.value as typeof form.tipo
                    setForm({
                      ...form,
                      tipo,
                      con_goce: esTipoConGoce(tipo) ? (tipo === "INCAPACIDAD" ? false : true) : false,
                    })
                  }}
                >
                  {TIPOS_INCIDENCIA.map((tipo) => (
                    <option key={tipo.valor} value={tipo.valor}>
                      {tipo.etiqueta}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Desde
                <Input
                  type="date"
                  value={form.fecha_inicio}
                  disabled={esLectura || guardando}
                  onChange={(evento) =>
                    setForm({
                      ...form,
                      fecha_inicio: evento.target.value,
                      fecha_fin: form.fecha_fin < evento.target.value ? evento.target.value : form.fecha_fin,
                    })
                  }
                />
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Hasta
                <Input
                  type="date"
                  value={form.fecha_fin}
                  disabled={esLectura || guardando}
                  min={form.fecha_inicio}
                  onChange={(evento) => setForm({ ...form, fecha_fin: evento.target.value })}
                />
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Motivo del catálogo (opcional)
                <select
                  className={SELECT}
                  value={form.id_motivo}
                  disabled={esLectura || guardando}
                  onChange={(evento) => setForm({ ...form, id_motivo: evento.target.value })}
                >
                  <option value="">Sin motivo del catálogo</option>
                  {motivosDisponibles.map((motivo) => (
                    <option key={motivo.id} value={motivo.id}>
                      {motivo.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Motivo
                <Input
                  value={form.motivo}
                  disabled={esLectura || guardando}
                  onChange={(evento) => setForm({ ...form, motivo: evento.target.value })}
                  placeholder="Explica la excepción"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-[12.5px]">
                <input
                  type="checkbox"
                  checked={form.dia_completo}
                  disabled={esLectura || guardando}
                  onChange={(evento) => setForm({ ...form, dia_completo: evento.target.checked })}
                />
                Día completo
              </label>
              {esTipoConGoce(form.tipo) ? (
                <label className="inline-flex items-center gap-2 text-[12.5px]">
                  <input
                    type="checkbox"
                    checked={form.con_goce}
                    disabled={esLectura || guardando}
                    onChange={(evento) => setForm({ ...form, con_goce: evento.target.checked })}
                  />
                  Con goce de sueldo
                </label>
              ) : null}
              <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] text-muted-foreground">
                informativo · no genera pago
              </span>
            </div>

            {modo !== "crear" ? (
              <>
                <div className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Resolución y auditoría
                </div>
                <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                  <p>
                    <strong>Estado:</strong> {etiquetaEstadoIncidencia(incidencia?.estado ?? "registrada")}
                  </p>
                  <p>
                    <strong>Resuelta por:</strong> {incidencia?.resuelta_por ?? "—"}
                  </p>
                  <p>
                    <strong>Creada:</strong> {fechaHoraCorta(incidencia?.created_at, zona)}
                  </p>
                  <p>
                    <strong>Actualizada:</strong> {fechaHoraCorta(incidencia?.updated_at, zona)}
                  </p>
                  {incidencia?.documento_ruta ? (
                    <p className="sm:col-span-2">
                      <strong>Documento:</strong> {incidencia.documento_ruta}
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            <p className="mt-4 rounded-md border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
              {modo === "crear"
                ? "Al guardar, la incidencia nace registrada; la aprobación es un paso posterior."
                : incidencia?.estado === "registrada"
                  ? "Solo se edita mientras está registrada. Al resolverla, queda inmutable y no se borra."
                  : "Una incidencia resuelta no se edita ni se borra."}
            </p>
          </div>

          <div className="flex justify-end gap-2 border-t border-border bg-muted/30 px-4 py-3">
            {esLectura ? (
              <>
                <Button variant="outline" size="sm" onClick={onCerrar} disabled={guardando}>
                  Cerrar
                </Button>
                {puedeResolver ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmar("rechazar")}
                      disabled={guardando}
                      className="text-destructive"
                    >
                      Rechazar
                    </Button>
                    <Button size="sm" onClick={() => setConfirmar("aprobar")} disabled={guardando}>
                      Aprobar
                    </Button>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={onCerrar} disabled={guardando}>
                  Cancelar
                </Button>
                <Button size="sm" onClick={() => void guardar()} disabled={guardando || empleados.length === 0}>
                  {guardando ? "Guardando…" : modo === "crear" ? "Guardar incidencia" : "Guardar cambios"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        abierto={Boolean(confirmar)}
        titulo={confirmar === "aprobar" ? "¿Aprobar esta incidencia?" : "¿Rechazar esta incidencia?"}
        descripcion={
          confirmar === "aprobar"
            ? "Quedará aprobada y registrada a tu nombre. No se podrá editar ni borrar después."
            : "Quedará rechazada y registrada a tu nombre. No se podrá editar ni borrar después."
        }
        textoConfirmar={confirmar === "aprobar" ? "Aprobar incidencia" : "Rechazar incidencia"}
        peligroso={confirmar === "rechazar"}
        cargando={guardando}
        onConfirmar={() => void resolver()}
        onCancelar={() => {
          if (!guardando) setConfirmar(null)
        }}
      />
    </>
  )
}
