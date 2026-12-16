"use client"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { cn } from "@/lib/utils"
import type {
  AsignacionProgramacion,
  DiaSemana,
  EmpleadoProgramable,
  FestivoC5,
  PatronTurnoOpcion,
} from "@/types/turnos"

/**
 * Rejilla semanal: filas por empleado, columnas por día. Dumb: la semana, los festivos
 * C5 y las asignaciones llegan por props; la celda avisa a la pantalla (que abre el
 * ModalAsignacion en P5).
 *
 * ⚠️ Sin `onCelda` las celdas quedan apagadas: P4 no asigna todavía. La rejilla no
 *    consulta la base ni calcula tiempos; los festivos son de la C5 del 1.0 y solo se
 *    muestran (el festivo de centro gana sobre el de empresa en la celda).
 */
export function RejillaProgramacion({
  dias,
  empleados,
  programacion,
  patrones,
  festivos,
  onCelda,
}: {
  dias: DiaSemana[]
  empleados: EmpleadoProgramable[]
  programacion: AsignacionProgramacion[]
  patrones: PatronTurnoOpcion[]
  festivos: FestivoC5[]
  onCelda?: (
    empleado: EmpleadoProgramable,
    fecha: string,
    asignacion: AsignacionProgramacion | null,
  ) => void
}) {
  const nombrePorPatron = new Map(patrones.map((patron) => [patron.id, patron.nombre]))
  const asignacionPorClave = new Map(
    programacion.map((asignacion) => [`${asignacion.id_empleado}|${asignacion.fecha}`, asignacion]),
  )

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
        <thead className="bg-surface-2/60">
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-20 min-w-[220px] border-b border-border bg-surface-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Empleado
            </th>
            {dias.map((dia) => (
              <th
                key={dia.fecha}
                scope="col"
                className="min-w-[132px] border-b border-l border-border px-2 py-2 align-top"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {dia.abreviatura}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{dia.numero}</span>
                </div>
                {dia.es_festivo && (
                  <Pildora tono="aviso" title={dia.festivo_nombre ?? "Festivo de empresa"}>
                    {dia.festivo_nombre ?? "Festivo"}
                  </Pildora>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {empleados.length === 0 ? (
            <tr>
              <td
                colSpan={dias.length + 1}
                className="px-4 py-10 text-center text-sm text-muted-foreground"
              >
                No hay empleados visibles con estos filtros. Prueba con otro centro, área o
                empleado.
              </td>
            </tr>
          ) : (
            empleados.map((empleado) => (
              <tr key={empleado.id} className="border-t border-border">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-border bg-background px-3 py-2 text-left align-top font-normal"
                >
                  <div className="truncate text-sm font-medium">{empleado.nombre_completo}</div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {empleado.numero_empleado} · {empleado.centro_nombre}
                    {empleado.area_nombre ? ` · ${empleado.area_nombre}` : ""}
                  </div>
                </th>

                {dias.map((dia) => {
                  const asignacion =
                    asignacionPorClave.get(`${empleado.id}|${dia.fecha}`) ?? null
                  const festivo =
                    festivos.find(
                      (candidato) =>
                        candidato.fecha === dia.fecha &&
                        candidato.id_centro === empleado.id_centro,
                    ) ??
                    festivos.find(
                      (candidato) => candidato.fecha === dia.fecha && candidato.id_centro === null,
                    ) ??
                    null
                  const patron = asignacion
                    ? (nombrePorPatron.get(asignacion.id_patron) ?? "Turno no disponible")
                    : null
                  const etiqueta = [
                    empleado.nombre_completo,
                    dia.fecha,
                    asignacion ? (patron ?? "Turno no disponible") : "sin asignación",
                    festivo ? `festivo ${festivo.nombre}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")

                  const contenido = (
                    <>
                      <span
                        className={cn(
                          "block truncate text-xs font-medium",
                          asignacion ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {asignacion ? patron : "—"}
                      </span>
                      {festivo && (
                        <span className="mt-1 block truncate text-[10.5px] font-medium text-warning">
                          Festivo · {festivo.nombre}
                        </span>
                      )}
                    </>
                  )

                  return (
                    <td
                      key={dia.fecha}
                      className={cn(
                        "min-w-[132px] border-l border-border p-1 align-top",
                        (festivo || dia.es_festivo) && "bg-warning-bg/40",
                      )}
                    >
                      {onCelda ? (
                        <button
                          type="button"
                          onClick={() => onCelda(empleado, dia.fecha, asignacion)}
                          title={asignacion?.nota ? `${etiqueta} · ${asignacion.nota}` : etiqueta}
                          aria-label={`${etiqueta}${asignacion?.nota ? `. Nota: ${asignacion.nota}` : ""}`}
                          className={cn(
                            "flex min-h-[64px] w-full flex-col justify-center rounded-md border border-transparent px-2 py-1.5 text-left transition-colors",
                            "hover:border-primary/40 hover:bg-hover-background",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          )}
                        >
                          {contenido}
                        </button>
                      ) : (
                        <div
                          title={etiqueta}
                          className="flex min-h-[64px] w-full flex-col justify-center rounded-md px-2 py-1.5 text-left"
                        >
                          {contenido}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
