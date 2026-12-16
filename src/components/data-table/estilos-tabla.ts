/**
 * CLASES DE LA FAMILIA data-table.
 *
 * Todo sale de tokens semánticos: ni un solo color literal. Ésa es la razón por
 * la que la tabla se ve bien en las 4 combinaciones (2 paletas × 2 modos) sin
 * una sola regla condicional.
 *
 * ⚠️ La densidad es una decisión de producto, no un gusto: `h-11` en móvil
 *    (dedo) y `md:h-[34px]` en escritorio (datos). Está aquí una sola vez para
 *    que las 12 listas no la repitan -- y para poder cambiarla en un lugar.
 */
export const TABLA = {
  contenedor: "relative w-full overflow-hidden rounded-lg border border-border bg-surface",
  scroll: "w-full overflow-x-auto",

  tabla: "w-full border-collapse text-sm",
  encabezado: "bg-th",
  th: "h-9 whitespace-nowrap border-b border-border px-3 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
  thOrdenable:
    "cursor-pointer select-none transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
  thActivo: "text-foreground",
  thOrden: "ml-1 inline-block align-middle",

  fila: "border-b border-border transition-colors last:border-0",
  filaClicable:
    "cursor-pointer hover:bg-hover-background focus-visible:bg-hover-background focus-visible:outline-none",
  filaSeleccionada: "bg-primary-bg/60",

  td: "h-11 px-3 align-middle text-sm md:h-[34px]",
  tdNumero: "tabular-nums",
  tdAcciones: "w-px whitespace-nowrap px-2 text-right",

  acciones: "flex items-center justify-end gap-1",

  celdaVacia: "px-3 py-16 text-center",
  vacioTitulo: "text-sm font-medium text-foreground",
  vacioDescripcion: "mx-auto mt-1 max-w-prose text-xs text-muted-foreground",

  pie: "flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-2",
  pieTexto: "text-xs text-muted-foreground tabular-nums",

  casilla:
    "h-4 w-4 cursor-pointer rounded border-border text-primary accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
} as const
