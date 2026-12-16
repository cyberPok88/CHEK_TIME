"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { crearCorreccion, resolverCorreccion } from "@/lib/actions/correcciones"
import { correccionSchema, primerError } from "@/lib/validaciones/incidencias"
import {
  TIPOS_CORRECCION,
  etiquetaEstadoCorreccion,
  fechaHoraCorta,
  fechaHoraLocal,
  fechaLocalDeIso,
  hoyCorto,
  type AccionResolucion,
  type CorreccionFila,
  type EmpleadoOpcion,
  type MotivoOpcion,
  type PermisosCorrecciones,
  type TipoCorreccion,
} from "@/types/incidencias"
import { ETIQUETA_TIPO, type TipoMarcaje } from "@/types/marcajes"
import { SelectorMarcaje } from "@/components/correcciones/selector-marcaje"

const SELECT =
  "h-9 w-full rounded-md border border-border bg-surface px-2 text-[12.5px] text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"

type Modo = "crear" | "ver"

/**
 * Modal de corrección: solicitud y resolución.
 *
 * ⚠️ No hay modo edición: `tr_correcciones_inmutables` congela el contenido y
 *    la 1.4 no llega a `aplicada`. Si la solicitud está mal, se rechaza y se
 *    crea otra.
 * ⚠️ `afecta_horas_extra` no se captura: la 1.4 fija false y la doble firma es V2.
 */
export function ModalCorreccion({
  modo,
  correccion,
  empleados,
  motivos,
  permisos,
  onCerrar,
  onGuardada,
}: {
  modo: Modo
  correccion: CorreccionFila | null
  empleados: EmpleadoOpcion[]
  motivos: MotivoOpcion[]
  permisos: PermisosCorrecciones
  onCerrar: () => void
  onGuardada: (aviso: string) => void
}) {
  const esLectura = modo === "ver"
  const empleadoInicial =
    empleados.find((fila) => fila.id === (correccion?.id_empleado ?? empleados[0]?.id)) ?? null
  const zonaInicial = empleadoInicial?.zona_horaria ?? "America/Mexico_City"

  const [form, setForm] = useState(() => ({
    id_empleado: correccion?.id_empleado ?? empleados[0]?.id ?? "",
    tipo: (correccion?.tipo ?? "CORREGIR_HORA") as TipoCorreccion,
    fecha: correccion?.fecha ?? hoyCorto(),
    id_marcaje: correccion?.id_marcaje ?? "",
    valor_propuesto: correccion?.valor_propuesto
      ? fechaHoraLocal(correccion.valor_propuesto, zonaInicial)
      : "",
    motivo: correccion?.motivo ?? "",
    id_motivo: correccion?.id_motivo ?? "",
  }))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<AccionResolucion | null>(null)

  const empleado = empleados.find((fila) => fila.id === form.id_empleado)
  const zona = empleado?.zona_horaria ?? "America/Mexico_City"
  const requiereMarcaje = form.tipo !== "AGREGAR_MARCAJE"
  const requiereValor = form.tipo !== "ANULAR_MARCAJE"
  const etiquetaMarcaje = correccion?.marcaje_tipo
    ? (ETIQUETA_TIPO[correccion.marcaje_tipo as TipoMarcaje] ?? correccion.marcaje_tipo)
    : null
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

  const puedeResolver =
    modo === "ver" && correccion?.estado === "solicitada" && permisos.aprobar

  const guardar = async () => {
    const parseo = correccionSchema.safeParse({
      id_empleado: form.id_empleado,
      tipo: form.tipo,
      fecha: form.fecha,
      id_marcaje: form.id_marcaje || null,
      valor_propuesto: form.valor_propuesto || null,
      motivo: form.motivo,
      id_motivo: form.id_motivo || null,
    })
    if (!parseo.success) {
      setError(primerError(parseo.error))
      return
    }
    setGuardando(true)
    setError(null)
    const resultado = await crearCorreccion(parseo.data)
    setGuardando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    toast.success(resultado.aviso)
    onGuardada(resultado.aviso)
  }

  const resolver = async () => {
    if (!correccion || !confirmar) return
    setGuardando(true)
    setError(null)
    const resultado = await resolverCorreccion({ id: correccion.id, accion: confirmar })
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
        aria-label="Corrección"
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
                {modo === "crear" ? "Correcciones · /dashboard/correcciones" : "Corrección"}
              </p>
              <h2 className="truncate text-[15px] font-bold">
                {modo === "crear"
                  ? "Solicitar corrección"
                  : `${correccion?.empleado ?? "—"} · ${correccion?.numero_empleado ?? "—"}`}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {correccion ? (
                <Pildora tono={correccion.estado === "aprobada" ? "exito" : correccion.estado === "rechazada" ? "peligro" : "aviso"}>
                  {etiquetaEstadoCorreccion(correccion.estado)}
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
              Solicitud
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Empleado
                <select
                  className={SELECT}
                  value={form.id_empleado}
                  disabled={esLectura || guardando}
                  onChange={(evento) => {
                    setForm({
                      ...form,
                      id_empleado: evento.target.value,
                      id_marcaje: "",
                      valor_propuesto: "",
                      fecha: hoyCorto(),
                    })
                  }}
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
                    const tipo = evento.target.value as TipoCorreccion
                    setForm({
                      ...form,
                      tipo,
                      id_marcaje: "",
                      valor_propuesto: "",
                    })
                  }}
                >
                  {TIPOS_CORRECCION.map((tipo) => (
                    <option key={tipo.valor} value={tipo.valor}>
                      {tipo.etiqueta}
                    </option>
                  ))}
                </select>
              </label>

              {requiereMarcaje ? (
                <div className="flex flex-col gap-1 text-[12px] text-muted-foreground sm:col-span-2">
                  Marcaje
                  {esLectura ? (
                    <p className="text-[12.5px] text-foreground">
                      {correccion?.marcaje_tipo && correccion?.marcaje_ocurrido_en
                        ? `${etiquetaMarcaje} · ${fechaHoraCorta(correccion.marcaje_ocurrido_en, zona)}`
                        : "—"}
                    </p>
                  ) : (
                    <SelectorMarcaje
                      key={`${form.id_empleado}:${form.tipo}`}
                      idEmpleado={form.id_empleado}
                      numeroEmpleado={empleado?.numero_empleado ?? ""}
                      zonaHoraria={zona}
                      valor={form.id_marcaje}
                      disabled={guardando}
                      onCambiar={(seleccionado) => {
                        setForm({
                          ...form,
                          id_marcaje: seleccionado?.id ?? "",
                          fecha: seleccionado
                            ? fechaLocalDeIso(seleccionado.ocurrido_en, zona)
                            : form.fecha,
                        })
                      }}
                    />
                  )}
                </div>
              ) : null}

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Fecha
                <Input
                  type="date"
                  value={form.fecha}
                  disabled={esLectura || guardando || (requiereMarcaje && modo === "crear")}
                  onChange={(evento) => setForm({ ...form, fecha: evento.target.value })}
                />
              </label>

              {requiereValor ? (
                <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                  Valor propuesto
                  <Input
                    type="datetime-local"
                    value={form.valor_propuesto}
                    disabled={esLectura || guardando}
                    onChange={(evento) =>
                      setForm({
                        ...form,
                        valor_propuesto: evento.target.value,
                        fecha:
                          form.tipo === "AGREGAR_MARCAJE" && evento.target.value
                            ? evento.target.value.slice(0, 10)
                            : form.fecha,
                      })
                    }
                  />
                </label>
              ) : null}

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

              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground sm:col-span-2">
                Motivo
                <Input
                  value={form.motivo}
                  disabled={esLectura || guardando}
                  onChange={(evento) => setForm({ ...form, motivo: evento.target.value })}
                  placeholder="Explica qué pasó (mínimo 10 caracteres)"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] text-muted-foreground">
                Afecta horas extra: No (V2)
              </span>
              <span className="text-[11.5px] text-muted-foreground">
                La doble firma no se implementa en 1.4; la base fija `afecta_horas_extra=false`.
              </span>
            </div>

            {modo === "ver" ? (
              <>
                <div className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Resolución y auditoría
                </div>
                <div className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2">
                  <p>
                    <strong>Estado:</strong> {etiquetaEstadoCorreccion(correccion?.estado ?? "solicitada")}
                  </p>
                  <p>
                    <strong>Solicitó:</strong> {correccion?.solicitante ?? "—"}
                  </p>
                  <p>
                    <strong>Resolvió:</strong> {correccion?.resolutor ?? "—"}
                  </p>
                  <p>
                    <strong>Aplicada:</strong> {correccion?.aplicada_en ? fechaHoraCorta(correccion.aplicada_en, zona) : "— (V2)"}
                  </p>
                  <p>
                    <strong>Creada:</strong> {fechaHoraCorta(correccion?.created_at, zona)}
                  </p>
                  <p>
                    <strong>Actualizada:</strong> {fechaHoraCorta(correccion?.updated_at, zona)}
                  </p>
                  <p>
                    <strong>Segunda firma:</strong> {correccion?.segunda_firma_por ? "Presente" : "— (V2)"}
                  </p>
                  <p>
                    <strong>Motivo del catálogo:</strong> {correccion?.motivo_catalogo ?? "—"}
                  </p>
                </div>
              </>
            ) : null}

            <p className="mt-4 rounded-md border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
              {modo === "crear"
                ? "La solicitud es inmutable: si está mal, se rechaza y se crea otra. No modifica el marcaje ni el motor."
                : correccion?.estado === "solicitada"
                  ? "Al aprobar o rechazar, la corrección queda resuelta a tu nombre. No se modifica el marcaje."
                  : "La corrección ya está resuelta. Su contenido es inmutable y no se borra."}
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
                  {guardando ? "Solicitando…" : "Solicitar corrección"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        abierto={Boolean(confirmar)}
        titulo={confirmar === "aprobar" ? "¿Aprobar esta corrección?" : "¿Rechazar esta corrección?"}
        descripcion={
          confirmar === "aprobar"
            ? "Quedará aprobada y registrada a tu nombre. No modifica el marcaje."
            : "Quedará rechazada y registrada a tu nombre. El motivo original permanece."
        }
        textoConfirmar={confirmar === "aprobar" ? "Aprobar corrección" : "Rechazar corrección"}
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
