"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { RangoFechas } from "@/components/data-table/filtros/rango-fechas"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import {
  ESTADOS_INCIDENCIA,
  TIPOS_INCIDENCIA,
  filtrosIncidenciasIniciales,
  type FiltrosIncidencias as FiltrosIncidenciasTipo,
  type EstadoIncidencia,
  type TipoIncidencia,
} from "@/types/incidencias"

/**
 * Filtros de la bandeja de incidencias. Dumb: todo entra por props.
 *
 * ⚠️ La paginación es del SERVIDOR: cualquier cambio vuelve a la página 1.
 */
export function FiltrosIncidencias({
  filtros,
  onCambiar,
  activos,
}: {
  filtros: FiltrosIncidenciasTipo
  onCambiar: (filtros: FiltrosIncidenciasTipo) => void
  activos: number
}) {
  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(filtrosIncidenciasIniciales())}>
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(busqueda) => onCambiar({ ...filtros, busqueda, pagina: 1 })}
        placeholder="Nombre, apellidos o número…"
      />

      <FiltroSelect
        etiqueta="Tipo"
        valor={filtros.tipo}
        onCambiar={(tipo) => onCambiar({ ...filtros, tipo: tipo as TipoIncidencia | "", pagina: 1 })}
        opciones={TIPOS_INCIDENCIA.map((tipo) => ({ valor: tipo.valor, etiqueta: tipo.etiqueta }))}
      />

      <FiltroSelect
        etiqueta="Estado"
        valor={filtros.estado}
        onCambiar={(estado) =>
          onCambiar({ ...filtros, estado: estado as EstadoIncidencia | "", pagina: 1 })
        }
        opciones={ESTADOS_INCIDENCIA.map((estado) => ({ valor: estado.valor, etiqueta: estado.etiqueta }))}
      />

      <RangoFechas
        desde={filtros.desde}
        hasta={filtros.hasta}
        onCambiar={(rango) => onCambiar({ ...filtros, desde: rango.desde, hasta: rango.hasta, pagina: 1 })}
        etiqueta="Periodo"
      />
    </FiltrosBar>
  )
}
