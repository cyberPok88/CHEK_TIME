import type { ComponentType } from "react"
import type { ColumnDef } from "@tanstack/react-table"

/**
 * CONTRATO DEL KIT — la tabla, sus filtros y sus estados.
 *
 * ⚠️ Este archivo es el más caro de romper de toda la Guía 0.8: lo importan los
 *    9 componentes de `data-table/` y las 12 listas del producto.
 */

/**
 * La columna. Re-exporta el tipo de TanStack con el tipo de fila ya fijado,
 * para que ningún CRUD tenga que importar TanStack ni escribir cuatro genéricos.
 */
export type ColumnaTabla<T> = ColumnDef<T, unknown>

export type DireccionOrden = "asc" | "desc"

/** Qué columna manda y en qué sentido. Sin columna, la consulta usa su orden natural. */
export type OrdenTabla = {
  columna: string | null
  direccion: DireccionOrden
}

export const ORDEN_INICIAL: OrdenTabla = { columna: null, direccion: "asc" }

/** Simple: una fila. Múltiple: con casillas. `ninguna` no se representa: se omite el prop. */
export type ModoSeleccion = "simple" | "multiple"

/**
 * ⚠️ `ids` son STRINGS aunque la base use bigint: un bigint de JS pierde
 *    precisión al pasar a número (marcajes.id es bigint).
 */
export type SeleccionTabla = {
  modo: ModoSeleccion
  ids: readonly string[]
  onCambiar: (ids: string[]) => void
}

/**
 * Paginación EN SERVIDOR. El kit no corta arreglos: recibe la página que ya
 * vino y avisa a dónde quiere ir. `pagina` es 1-based porque es lo que se lee.
 */
export type PaginacionTabla = {
  pagina: number
  porPagina: number
  total: number
  onCambiar: (pagina: number) => void
}

/** Obligatorio a propósito: cada pantalla dice qué falta, no "no hay datos". */
export type EstadoVacio = {
  titulo: string
  descripcion: string
}

export type IconoAccion = ComponentType<{ className?: string; "aria-hidden"?: boolean }>

/** Una acción de la columna final de la tabla. */
export type AccionFila = {
  id: string
  etiqueta: string
  icono: IconoAccion
  onEjecutar: () => void
  deshabilitada?: boolean
  /**
   * POR QUÉ no se puede ejecutar. Va en el `title` después de la etiqueta
   * («Editar — Los roles blindados no se editan») y sólo se usa con `deshabilitada`.
   *
   * ⚠️ Sin esto, un botón apagado se lee como un botón roto: la etiqueta dice qué
   *    hace, no por qué no deja. Es el hueco que llevó a la 0.10 a inventar botones
   *    de texto para no quedarse muda (ver Anexo B, 13 Dic 2026).
   */
  motivo?: string
  /** Pinta el botón en rojo semántico. No ejecuta nada distinto. */
  peligrosa?: boolean
}

/**
 * Lo que la página le pasa a la tabla. TODO es controlado: el kit no guarda
 * página, orden ni selección. Por eso la paginación puede ser del servidor y
 * por eso el componente se prueba con datos inventados.
 */
export type DataTableProps<T> = {
  columnas: ColumnaTabla<T>[]
  filas: T[]
  /** Cómo se identifica una fila para seleccionarla. */
  obtenerId: (fila: T) => string
  /** Mientras es true se pinta el esqueleto y no las filas viejas. */
  cargando?: boolean
  orden?: OrdenTabla
  onOrden?: (orden: OrdenTabla) => void
  paginacion?: PaginacionTabla
  seleccion?: SeleccionTabla
  /** Ids de columnas visibles. Si se omite, se ven todas. */
  columnasVisibles?: string[]
  vacio: EstadoVacio
  onFilaClic?: (fila: T) => void
  className?: string
}
