import { cn } from "@/lib/utils"
import type { EstadoDesarrollo } from "@/types/shell"

/**
 * Los 3 estados del CHECK de la base, con su token.
 *
 * ⚠️ No hay un cuarto estado: `en_construccion` no existe en esta base. Si el
 *    CHECK crece, TypeScript obliga a cubrirlo aquí antes de compilar.
 */
const ESTILOS: Record<EstadoDesarrollo, { label: string; clases: string }> = {
  disponible: { label: "Disponible", clases: "border-success/30 bg-success-bg text-success" },
  en_desarrollo: { label: "En desarrollo", clases: "border-warning/30 bg-warning-bg text-warning" },
  planificado: { label: "Planificado", clases: "border-border bg-surface-2 text-muted-foreground" },
}

/**
 * Chip del estado de desarrollo de una pantalla.
 *
 * `compacto` existe para el menú: la fila ya mide 34 px en escritorio y un chip
 * de altura completa la deformaría.
 */
export function EstadoBadge({
  estado,
  compacto = false,
}: {
  estado: EstadoDesarrollo
  compacto?: boolean
}) {
  const estilo = ESTILOS[estado]

  return (
    <span
      title={`Estado del módulo: ${estilo.label}`}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border font-medium",
        compacto ? "px-1.5 text-[10px] leading-4" : "px-2 py-0.5 text-[11px]",
        estilo.clases,
      )}
    >
      {estilo.label}
    </span>
  )
}
