"use client"

import { ChevronDown } from "lucide-react"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { ESTADOS_FILTRO_DISPOSITIVOS, FILTROS_DISPOSITIVOS_INICIALES, type EstadoFiltroDispositivo, type FiltrosDispositivos as FiltrosDispositivosTipo } from "@/types/dispositivos"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * FILTROS DE DISPOSITIVOS (Guía 1.7).
 *
 * Dumb: recibe filtros, centros y el conteo de filtros activos; no consulta ni
 * filtra. El estado abre en "Vigentes (no archivados)".
 */
export function FiltrosDispositivos({
  filtros,
  onCambiar,
  centros,
  activos,
}: {
  filtros: FiltrosDispositivosTipo
  onCambiar: (filtros: FiltrosDispositivosTipo) => void
  centros: CentroOpcion[]
  activos: number
}) {
  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(FILTROS_DISPOSITIVOS_INICIALES)}>
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(busqueda) => onCambiar({ ...filtros, busqueda })}
        placeholder="Nombre o NS…"
      />

      <FiltroSelect
        etiqueta="Centro de trabajo"
        valor={filtros.centro}
        onCambiar={(centro) => onCambiar({ ...filtros, centro })}
        opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
        placeholder="Todos"
      />

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Estado</span>
        <div className="relative">
          <select
            value={filtros.estado}
            onChange={(evento) => onCambiar({ ...filtros, estado: evento.target.value as EstadoFiltroDispositivo })}
            className="h-9 min-w-40 appearance-none rounded-md border border-border bg-surface px-2 pr-8 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            {ESTADOS_FILTRO_DISPOSITIVOS.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
          />
        </div>
      </label>
    </FiltrosBar>
  )
}
