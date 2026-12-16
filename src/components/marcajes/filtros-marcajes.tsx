"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroMultiselect } from "@/components/data-table/filtros/filtro-multiselect"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltroSwitch } from "@/components/data-table/filtros/filtro-switch"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import { RangoFechas } from "@/components/data-table/filtros/rango-fechas"
import {
  TIPOS_MARCAJE,
  filtrosMarcajeIniciales,
  type FiltrosMarcaje,
  type TipoMarcaje,
} from "@/types/marcajes"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * Filtros del historial. Dumb: todo entra por props y nada se consulta aquí.
 *
 * ⭐ «Limpiar» vuelve a los ÚLTIMOS 7 DÍAS (D3), no a un rango vacío: un historial sin
 *    fechas traería meses de evidencia en la primera carga.
 *
 * ⚠️ El rango es de días calendario del centro (America/Mexico_City); la pantalla se lo
 *    pasa a `listarMarcajes`, que lo ancla al UTC-6 del centro.
 */
export function FiltrosMarcajes({
  filtros,
  onCambiar,
  centros,
  canales,
  activos,
}: {
  filtros: FiltrosMarcaje
  onCambiar: (filtros: FiltrosMarcaje) => void
  centros: CentroOpcion[]
  canales: { id: string; nombre: string }[]
  /** Cuántos filtros están puestos: gobierna el botón de limpiar. */
  activos: number
}) {
  return (
    <FiltrosBar activos={activos} onLimpiar={() => onCambiar(filtrosMarcajeIniciales())}>
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(busqueda) => onCambiar({ ...filtros, busqueda })}
        placeholder="Nombre, apellidos o número…"
      />

      <RangoFechas
        desde={filtros.desde}
        hasta={filtros.hasta}
        onCambiar={(rango) => onCambiar({ ...filtros, desde: rango.desde, hasta: rango.hasta })}
        etiqueta="Periodo"
      />

      <FiltroMultiselect
        etiqueta="Tipo"
        valores={filtros.tipos}
        onCambiar={(valores) => onCambiar({ ...filtros, tipos: valores as TipoMarcaje[] })}
        opciones={TIPOS_MARCAJE.map((tipo) => ({ valor: tipo.valor, etiqueta: tipo.etiqueta }))}
      />

      <FiltroSelect
        etiqueta="Sucursal"
        valor={filtros.id_centro}
        onCambiar={(id_centro) => onCambiar({ ...filtros, id_centro })}
        opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
      />

      <FiltroSelect
        etiqueta="Canal"
        valor={filtros.id_canal}
        onCambiar={(id_canal) => onCambiar({ ...filtros, id_canal })}
        opciones={canales.map((canal) => ({ valor: canal.id, etiqueta: canal.nombre }))}
      />

      <FiltroSwitch
        etiqueta="Sólo baja"
        activo={filtros.solo_baja}
        onCambiar={(solo_baja) => onCambiar({ ...filtros, solo_baja })}
        descripcion="Muestra las checadas de empleados dados de baja (aviso de vigencia excedida)"
      />
    </FiltrosBar>
  )
}
