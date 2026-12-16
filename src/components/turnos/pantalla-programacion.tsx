"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { FiltrosProgramacion } from "@/components/turnos/filtros-programacion"
import { ModalAsignacion } from "@/components/turnos/modal-asignacion"
import { RejillaProgramacion } from "@/components/turnos/rejilla-programacion"
import { listarProgramacionSemana } from "@/lib/actions/turnos"
import { useRegistrarAcciones } from "@/lib/stores/acciones-pagina-store"
import type {
  AsignacionProgramacion,
  DatosPantallaProgramacion,
  EmpleadoProgramable,
  FiltrosProgramacion as FiltrosProgramacionTipo,
  ProgramacionSemana,
} from "@/types/turnos"

/**
 * Programación semanal: rejilla por empleado/día, filtros, festivos C5 y asignación
 * con ModalAsignacion. La barra del Shell registra «Asignar patrón» con el id `crear`.
 *
 * ⚠️ La celda fija empleado/fecha del modal; el botón de la barra los deja elegir. La
 *    asignación se persiste por empleado/día (sin patrón base) y solo con patrones activos.
 */
export function PantallaProgramacion({ datos }: { datos: DatosPantallaProgramacion }) {
  const router = useRouter()
  const [filtros, setFiltros] = useState<FiltrosProgramacionTipo>({
    inicio: datos.semana.inicio,
    fin: datos.semana.fin,
    idCentro: "",
    idArea: "",
    idEmpleado: "",
    idPatron: "",
  })
  const [semana, setSemana] = useState<ProgramacionSemana>({
    semana: datos.semana,
    dias: datos.dias,
    empleados: datos.empleados,
    programacion: datos.programacion,
    festivos: datos.festivos,
  })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<{
    empleadoInicial?: EmpleadoProgramable
    fechaInicial?: string
    asignacion?: AsignacionProgramacion | null
  } | null>(null)

  const cargar = async (nuevos: FiltrosProgramacionTipo) => {
    setFiltros(nuevos)
    setCargando(true)
    setError(null)
    const resultado = await listarProgramacionSemana(nuevos)
    setCargando(false)
    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    setSemana(resultado.data)
  }

  const refrescar = (aviso: string) => {
    if (aviso) toast.success(aviso)
    setModal(null)
    router.refresh()
    void cargar(filtros)
  }

  const abrirCelda = (
    empleado: EmpleadoProgramable,
    fecha: string,
    asignacion: AsignacionProgramacion | null,
  ) => {
    setModal({ empleadoInicial: empleado, fechaInicial: fecha, asignacion })
  }

  useRegistrarAcciones([
    {
      id: "crear",
      label: "Asignar turno",
      variant: "default",
      onEjecutar: () => setModal({ fechaInicial: undefined, empleadoInicial: undefined }),
    },
  ])

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.02em]">Programación semanal</h1>
          <p className="text-[12.5px] text-muted-foreground">
            {semana.empleados.length} empleado{semana.empleados.length === 1 ? "" : "s"} ·{" "}
            {semana.programacion.length} asignación
            {semana.programacion.length === 1 ? "" : "es"} en la semana · clic en una celda para
            asignar o editar
          </p>
        </div>
      </div>

      <div className="flex flex-col">
        <FiltrosProgramacion
          filtros={filtros}
          onCambiar={(nuevos) => void cargar(nuevos)}
          semanaActual={datos.semana}
          centros={datos.centros}
          areas={datos.areas}
          empleados={datos.empleados}
          patrones={datos.patrones}
        />

        {error && (
          <p
            role="alert"
            className="m-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive"
          >
            {error}
          </p>
        )}

        <div className="p-3 sm:p-4">
          <RejillaProgramacion
            dias={semana.dias}
            empleados={semana.empleados}
            programacion={semana.programacion}
            patrones={datos.patrones}
            festivos={semana.festivos}
            onCelda={abrirCelda}
          />
          {cargando && (
            <p className="mt-2 text-right text-[11px] text-muted-foreground" aria-live="polite">
              Cargando semana…
            </p>
          )}
        </div>
      </div>

      {modal && (
        <ModalAsignacion
          empleados={datos.empleados}
          patrones={datos.patrones}
          empleadoInicial={modal.empleadoInicial}
          fechaInicial={modal.fechaInicial}
          asignacion={modal.asignacion}
          permisos={datos.permisos}
          onCerrar={() => setModal(null)}
          onGuardado={refrescar}
        />
      )}
    </div>
  )
}
