"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import {
  FILTROS_EMPLEADO_VACIOS,
  type AreaConCentro,
  type FiltrosEmpleado,
} from "@/types/empleados"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * Filtros del padrón. Dumb: recibe todo por props y no consulta nada.
 *
 * ⭐ El cambio de centro **limpia el área**. Sin eso se puede quedar un área de otro
 *    centro seleccionada y el resultado es una lista vacía que parece «no hay nadie».
 *
 * Los catálogos vienen en la lectura compuesta: un filtro que consulta es un filtro
 * que puede fallar.
 */
export function FiltrosEmpleados({
  filtros,
  onCambiar,
  centros,
  areas,
  activos,
}: {
  filtros: FiltrosEmpleado
  onCambiar: (filtros: FiltrosEmpleado) => void
  centros: CentroOpcion[]
  areas: AreaConCentro[]
  /** Cuántos filtros están puestos: gobierna el botón de limpiar. */
  activos: number
}) {
  const areasVisibles = filtros.centro
    ? areas.filter((area) => area.id_centro === filtros.centro)
    : areas

  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(FILTROS_EMPLEADO_VACIOS)}>
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(busqueda) => onCambiar({ ...filtros, busqueda })}
        placeholder="Nombre, apellidos o número…"
      />

      <FiltroSelect
        etiqueta="Centro"
        valor={filtros.centro}
        onCambiar={(centro) => onCambiar({ ...filtros, centro, area: "" })}
        opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
      />

      <FiltroSelect
        etiqueta="Área"
        valor={filtros.area}
        onCambiar={(area) => onCambiar({ ...filtros, area })}
        opciones={areasVisibles.map((area) => ({ valor: area.id, etiqueta: area.nombre }))}
        placeholder={areasVisibles.length === 0 ? "Sin áreas" : "Todas"}
        className={areasVisibles.length === 0 ? "opacity-60" : undefined}
      />

      <FiltroSelect
        etiqueta="Estado"
        valor={filtros.estado}
        onCambiar={(estado) => onCambiar({ ...filtros, estado })}
        opciones={[
          { valor: "activo", etiqueta: "Activo" },
          { valor: "suspendido", etiqueta: "Suspendido" },
          { valor: "baja", etiqueta: "Baja" },
          { valor: "archivado", etiqueta: "Archivado" },
        ]}
      />
    </FiltrosBar>
  )
}
