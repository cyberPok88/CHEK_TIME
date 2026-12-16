"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/data-table/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  asignarProgramacion,
  desasignarProgramacion,
  editarProgramacion,
} from "@/lib/actions/turnos"
import { hoyEnMexico } from "@/types/empleados"
import type {
  AsignacionProgramacion,
  EmpleadoProgramable,
  PatronTurnoOpcion,
  PermisosProgramacion,
} from "@/types/turnos"

/**
 * Modal de asignación de patrón por empleado y día (D1).
 *
 * ⚠️ El `id_supervisor` no se captura: la Server Action lo fija con la sesión. La
 *    celda fija empleado/fecha; el botón de la barra los deja elegir.
 * ⚠️ Desasignar es un DELETE y pide confirmación: la fecha queda sin patrón, pero la
 *    programación de los demás días no se toca.
 */
export function ModalAsignacion({
  empleados,
  patrones,
  empleadoInicial,
  fechaInicial,
  asignacion,
  permisos,
  onCerrar,
  onGuardado,
}: {
  empleados: EmpleadoProgramable[]
  patrones: PatronTurnoOpcion[]
  empleadoInicial?: EmpleadoProgramable
  fechaInicial?: string
  asignacion?: AsignacionProgramacion | null
  permisos: PermisosProgramacion
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [idEmpleado, setIdEmpleado] = useState(
    asignacion?.id_empleado ?? empleadoInicial?.id ?? empleados[0]?.id ?? "",
  )
  const [fecha, setFecha] = useState(asignacion?.fecha ?? fechaInicial ?? hoyEnMexico())
  const [idPatron, setIdPatron] = useState(asignacion?.id_patron ?? patrones[0]?.id ?? "")
  const [nota, setNota] = useState(asignacion?.nota ?? "")
  const [guardando, setGuardando] = useState(false)
  const [desasignando, setDesasignando] = useState(false)
  const [confirmarDesasignar, setConfirmarDesasignar] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (
        evento.key === "Escape" &&
        !guardando &&
        !desasignando &&
        !confirmarDesasignar
      ) {
        onCerrar()
      }
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, desasignando, confirmarDesasignar, onCerrar])

  const empleadoFijo = Boolean(empleadoInicial)
  const fechaFija = Boolean(fechaInicial)
  const puedeGuardar = asignacion ? permisos.editar : permisos.crear
  const puedeDesasignar = Boolean(asignacion) && permisos.borrar

  const guardar = async () => {
    if (!idEmpleado || !fecha || !idPatron) {
      setError("Elige empleado, fecha y turno.")
      return
    }

    setGuardando(true)
    setError(null)
    const resultado = asignacion
      ? await editarProgramacion({
          id: asignacion.id,
          id_patron: idPatron,
          nota,
        })
      : await asignarProgramacion({
          id_empleado: idEmpleado,
          fecha,
          id_patron: idPatron,
          nota,
        })
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  const desasignar = async () => {
    if (!asignacion) return
    setDesasignando(true)
    setError(null)
    const resultado = await desasignarProgramacion({ id: asignacion.id })
    setDesasignando(false)

    if (!resultado.ok) {
      setConfirmarDesasignar(false)
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 sm:items-center"
        onClick={() => {
          if (!guardando && !desasignando && !confirmarDesasignar) onCerrar()
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-asignacion-titulo"
          className="w-full max-w-lg rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
          onClick={(evento) => evento.stopPropagation()}
        >
          <h2 id="modal-asignacion-titulo" className="text-sm font-semibold">
            {asignacion ? "Editar asignación" : "Asignar turno"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Un turno por empleado y día. Solo se ofrecen turnos activos; el supervisor queda
            registrado con tu sesión.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Empleado *
              </span>
              <select
                value={idEmpleado}
                onChange={(evento) => setIdEmpleado(evento.target.value)}
                disabled={empleadoFijo}
                className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">Elige un empleado…</option>
                {empleados.map((empleado) => (
                  <option key={empleado.id} value={empleado.id}>
                    {empleado.nombre_completo} · {empleado.numero_empleado}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Fecha *
              </span>
              <Input
                type="date"
                value={fecha}
                onChange={(evento) => setFecha(evento.target.value)}
                disabled={fechaFija}
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Turno *
              </span>
              <select
                value={idPatron}
                onChange={(evento) => setIdPatron(evento.target.value)}
                className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Elige un turno…</option>
                {patrones.map((patron) => (
                  <option key={patron.id} value={patron.id}>
                    {patron.nombre} ({patron.clave})
                  </option>
                ))}
              </select>
              {patrones.length === 0 && (
                <span className="text-[11px] text-warning">
                  No hay turnos activos; crea o reactiva uno en Turnos y horarios.
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Nota
              </span>
              <Input
                value={nota}
                onChange={(evento) => setNota(evento.target.value)}
                maxLength={200}
                placeholder="Opcional (máx. 200 caracteres)"
              />
            </label>
          </div>

          <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
            Desasignar deja la fecha sin turno; no borra la programación de otros días ni el
            historial de cortes.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {puedeDesasignar && (
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto text-destructive hover:text-destructive"
                onClick={() => setConfirmarDesasignar(true)}
                disabled={guardando || desasignando}
              >
                Desasignar
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onCerrar} disabled={guardando || desasignando}>
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={() => void guardar()}
              disabled={guardando || desasignando || !puedeGuardar || !idEmpleado || !fecha || !idPatron}
            >
              {guardando ? "Guardando…" : asignacion ? "Guardar cambios" : "Asignar"}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        abierto={confirmarDesasignar}
        titulo="¿Desasignar este día?"
        descripcion="La fecha quedará sin turno para la persona. La programación de los demás días no se toca y los cortes cerrados se conservan."
        textoConfirmar="Desasignar"
        cargando={desasignando}
        onConfirmar={() => void desasignar()}
        onCancelar={() => {
          if (!desasignando) setConfirmarDesasignar(false)
        }}
      />
    </>
  )
}
