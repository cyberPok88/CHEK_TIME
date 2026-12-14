/**
 * EL KIT — componentes reutilizables de ChekTime (Guía 0.8).
 *
 * Lo importa todo lo que lista: `import { DataTable, Pildora } from "@/components/data-table"`.
 *
 * ⚠️ Si un archivo de esta carpeta no se exporta aquí, NADIE lo encuentra.
 *    `scripts/verificar-kit.mjs` lo comprueba.
 */
export { DataTable } from "./data-table"
export { TableSkeleton } from "./table-skeleton"
export { Pagination } from "./pagination"
export { ColumnSelector } from "./column-selector"
export type { ColumnaElegible } from "./column-selector"
export { ConfirmDialog } from "./confirm-dialog"
export { Pildora } from "./celdas/pildora"
export type { TonoPildora } from "./celdas/pildora"
export { crearColumnaAcciones } from "./columnas/crear-columna-acciones"
export { TABLA } from "./estilos-tabla"

export { FiltrosBar } from "./filtros-bar"
export { FiltroBusqueda } from "./filtros/filtro-busqueda"
export { FiltroSelect } from "./filtros/filtro-select"
export type { OpcionFiltro } from "./filtros/filtro-select"
export { FiltroMultiselect } from "./filtros/filtro-multiselect"
export { FiltroSwitch } from "./filtros/filtro-switch"
export { RangoFechas } from "./filtros/rango-fechas"
export type { RangoFechasValor } from "./filtros/rango-fechas"
export { SegmentedControl } from "./filtros/segmented-control"
export { ChipFiltro } from "./filtros/chip-filtro"

export type {
  AccionFila,
  ColumnaTabla,
  DataTableProps,
  DireccionOrden,
  EstadoVacio,
  IconoAccion,
  ModoSeleccion,
  OrdenTabla,
  PaginacionTabla,
  SeleccionTabla,
} from "@/types/table"
export { ORDEN_INICIAL } from "@/types/table"
