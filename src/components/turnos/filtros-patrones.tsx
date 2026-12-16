"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { filtrosPatronesIniciales, type FiltrosPatrones } from "@/types/turnos"

/**
 * Filtros de patrones. Dumb: todo entra por props; el filtrado y la paginación viven
 * en `PantallaTurnos` (la lista es corta y se resuelve en cliente).
 *
 * ⚠️ `Estado` abre en «Activos» (D4): los archivados no se ofrecen para nuevas fechas.
 */
export function FiltrosPatrones({
  filtros,
  onCambiar,
}: {
  filtros: FiltrosPatrones
  onCambiar: (filtros: FiltrosPatrones) => void
}) {
  const activos =
    (filtros.texto ? 1 : 0) +
    (filtros.estado !== "activos" ? 1 : 0) +
    (filtros.ciclo !== "todos" ? 1 : 0)

  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(filtrosPatronesIniciales())}>
      <FiltroBusqueda
        valor={filtros.texto}
        onCambiar={(texto) => onCambiar({ ...filtros, texto })}
        placeholder="Clave o nombre…"
        etiqueta="Buscar turno"
      />

      <FiltroSelect
        etiqueta="Estado"
        valor={filtros.estado === "todos" ? "" : filtros.estado}
        onCambiar={(valor) =>
          onCambiar({
            ...filtros,
            estado: valor === "activos" || valor === "archivados" ? valor : "todos",
          })
        }
        opciones={[
          { valor: "activos", etiqueta: "Activos" },
          { valor: "archivados", etiqueta: "Archivados" },
        ]}
        placeholder="Todos"
      />

      <FiltroSelect
        etiqueta="Ciclo"
        valor={filtros.ciclo === "todos" ? "" : filtros.ciclo}
        onCambiar={(valor) =>
          onCambiar({
            ...filtros,
            ciclo: valor === "diario" || valor === "semanal" ? valor : "todos",
          })
        }
        opciones={[
          { valor: "diario", etiqueta: "Diario" },
          { valor: "semanal", etiqueta: "Semanal" },
        ]}
        placeholder="Todos"
      />
    </FiltrosBar>
  )
}
