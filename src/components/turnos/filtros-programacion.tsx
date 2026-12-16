"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"

import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { Button } from "@/components/ui/button"
import type { AreaConCentro } from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"
import {
  moverSemana,
  type EmpleadoProgramable,
  type FiltrosProgramacion as FiltrosProgramacionTipo,
  type PatronTurnoOpcion,
  type Semana,
} from "@/types/turnos"

/**
 * Filtros de la programación semanal: navegación de semana + centro/área/empleado/patrón.
 * Dumb: todo entra por props; la carga la hace `PantallaProgramacion`.
 *
 * ⚠️ La semana se mueve con `moverSemana` (7 días), no con un date picker libre: el
 *    grid siempre muestra una semana completa lunes–domingo.
 */
const FORMATO_FECHA = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
})

function formatearFecha(fecha: string): string {
  return FORMATO_FECHA.format(new Date(`${fecha}T12:00:00Z`))
}

export function FiltrosProgramacion({
  filtros,
  onCambiar,
  semanaActual,
  centros,
  areas,
  empleados,
  patrones,
}: {
  filtros: FiltrosProgramacionTipo
  onCambiar: (filtros: FiltrosProgramacionTipo) => void
  semanaActual: Semana
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  empleados: EmpleadoProgramable[]
  patrones: PatronTurnoOpcion[]
}) {
  const semana = { inicio: filtros.inicio, fin: filtros.fin }
  const fueraDeHoy =
    filtros.inicio !== semanaActual.inicio || filtros.fin !== semanaActual.fin
  const activos =
    (filtros.idCentro ? 1 : 0) +
    (filtros.idArea ? 1 : 0) +
    (filtros.idEmpleado ? 1 : 0) +
    (filtros.idPatron ? 1 : 0) +
    (fueraDeHoy ? 1 : 0)

  return (
    <FiltrosBar
      activos={activos}
      onLimpiar={() =>
        onCambiar({
          ...semanaActual,
          idCentro: "",
          idArea: "",
          idEmpleado: "",
          idPatron: "",
        })
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onCambiar({ ...filtros, ...moverSemana(semana, -1) })}
            aria-label="Semana anterior"
            title="Semana anterior"
          >
            <ChevronLeft aria-hidden className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onCambiar({ ...filtros, ...semanaActual })}
            disabled={!fueraDeHoy}
          >
            Hoy
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onCambiar({ ...filtros, ...moverSemana(semana, 1) })}
            aria-label="Semana siguiente"
            title="Semana siguiente"
          >
            <ChevronRight aria-hidden className="h-3.5 w-3.5" />
          </Button>
        </div>

        <span className="whitespace-nowrap text-xs font-medium text-foreground">
          {formatearFecha(filtros.inicio)} – {formatearFecha(filtros.fin)}
        </span>
      </div>

      <FiltroSelect
        etiqueta="Centro"
        valor={filtros.idCentro}
        onCambiar={(valor) => onCambiar({ ...filtros, idCentro: valor })}
        opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
        placeholder="Todos"
      />

      <FiltroSelect
        etiqueta="Área"
        valor={filtros.idArea}
        onCambiar={(valor) => onCambiar({ ...filtros, idArea: valor })}
        opciones={areas.map((area) => ({ valor: area.id, etiqueta: area.nombre }))}
        placeholder="Todas"
      />

      <FiltroSelect
        etiqueta="Empleado"
        valor={filtros.idEmpleado}
        onCambiar={(valor) => onCambiar({ ...filtros, idEmpleado: valor })}
        opciones={empleados.map((empleado) => ({
          valor: empleado.id,
          etiqueta: `${empleado.nombre_completo} · ${empleado.numero_empleado}`,
        }))}
        placeholder="Todos"
      />

      <FiltroSelect
        etiqueta="Turno"
        valor={filtros.idPatron}
        onCambiar={(valor) => onCambiar({ ...filtros, idPatron: valor })}
        opciones={patrones.map((patron) => ({ valor: patron.id, etiqueta: patron.nombre }))}
        placeholder="Todos"
      />
    </FiltrosBar>
  )
}
