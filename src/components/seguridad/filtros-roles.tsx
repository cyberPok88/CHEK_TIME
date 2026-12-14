"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect, type OpcionFiltro } from "@/components/data-table/filtros/filtro-select"
import { ChipFiltro } from "@/components/data-table/filtros/chip-filtro"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { FILTROS_ROL_VACIOS, TEXTO_TIPO, type FiltrosRol } from "@/types/roles"

/**
 * Filtros de la lista de roles. Dumb: recibe todo por props.
 *
 * ⚠️ Sin debounce, y no por olvido: el filtro corre en MEMORIA sobre las filas que ya
 *    vinieron (plan §4.1). Un retraso aquí no ahorra ni una consulta.
 *
 * ⚠️ Las etiquetas de «Tipo» salen de `TEXTO_TIPO`: la píldora de la tabla y el filtro no
 *    pueden decir «Blindado» de dos formas.
 */

/** Las dos clases de rol que se pueden filtrar. «Todos» es el `placeholder` del select. */
const TIPOS: OpcionFiltro[] = [
  { valor: "blindado", etiqueta: TEXTO_TIPO.blindado },
  { valor: "propio", etiqueta: TEXTO_TIPO.propio },
]

export function FiltrosRoles({
  filtros,
  onCambiar,
  activos,
}: {
  filtros: FiltrosRol
  onCambiar: (filtros: FiltrosRol) => void
  activos: number
}) {
  const etiquetaTipo = TIPOS.find((tipo) => tipo.valor === filtros.tipo)?.etiqueta ?? ""
  const busqueda = filtros.busqueda.trim()

  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(FILTROS_ROL_VACIOS)}>
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(valor) => onCambiar({ ...filtros, busqueda: valor })}
        placeholder="Nombre o clave…"
        className="sm:w-72"
      />

      <FiltroSelect
        etiqueta="Tipo"
        valor={filtros.tipo}
        onCambiar={(tipo) => onCambiar({ ...filtros, tipo })}
        opciones={TIPOS}
        placeholder="Todos"
      />

      {(busqueda !== "" || etiquetaTipo !== "") && (
        <div className="flex w-full flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Filtros puestos
          </span>

          {busqueda !== "" && (
            <ChipFiltro onQuitar={() => onCambiar({ ...filtros, busqueda: "" })}>
              Búsqueda: {busqueda}
            </ChipFiltro>
          )}

          {etiquetaTipo !== "" && (
            <ChipFiltro onQuitar={() => onCambiar({ ...filtros, tipo: "" })}>
              Tipo: {etiquetaTipo}
            </ChipFiltro>
          )}
        </div>
      )}
    </FiltrosBar>
  )
}
