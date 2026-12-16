import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { paginasVisibles, rangoDePagina, totalDePaginas } from "@/lib/tabla"
import { cn } from "@/lib/utils"
import { TABLA } from "@/components/data-table/estilos-tabla"
import type { PaginacionTabla } from "@/types/table"

/**
 * Pie de la tabla: el rango visible y a dónde se puede ir.
 *
 * ⚠️ Los números de página salen de `paginasVisibles()` (lib/tabla.ts), no de un
 *    map sobre el total: auditoría puede tener 200 páginas y 200 botones no
 *    caben ni ayudan.
 */
export function Pagination({
  paginacion,
  className,
}: {
  paginacion: PaginacionTabla
  className?: string
}) {
  const { pagina, porPagina, total, onCambiar } = paginacion
  const paginas = totalDePaginas(total, porPagina)
  const { pagina: actual, desde, hasta } = rangoDePagina(pagina, porPagina, total)

  const numeros = paginasVisibles(actual, paginas)

  return (
    <div className={cn(TABLA.pie, className)}>
      <p className={TABLA.pieTexto}>
        {total === 0
          ? "Sin registros"
          : `${desde + 1}–${hasta + 1} de ${total.toLocaleString("es-MX")}`}
      </p>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onCambiar(actual - 1)}
          disabled={actual <= 1}
          aria-label="Página anterior"
          className="h-8 w-8"
        >
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </Button>

        {numeros.map((numero) => (
          <Button
            key={numero}
            variant={numero === actual ? "outline" : "ghost"}
            size="icon"
            onClick={() => onCambiar(numero)}
            aria-current={numero === actual ? "page" : undefined}
            aria-label={`Página ${numero}`}
            className={cn(
              "h-8 w-8 text-xs tabular-nums",
              numero === actual &&
                "border-primary/40 bg-primary-bg font-semibold text-primary hover:bg-primary-bg/80",
            )}
          >
            {numero}
          </Button>
        ))}

        <Button
          variant="ghost"
          size="icon"
          onClick={() => onCambiar(actual + 1)}
          disabled={actual >= paginas}
          aria-label="Página siguiente"
          className="h-8 w-8"
        >
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
