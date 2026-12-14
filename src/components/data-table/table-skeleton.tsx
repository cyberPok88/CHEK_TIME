import { cn } from "@/lib/utils"
import { TABLA } from "@/components/data-table/estilos-tabla"

/**
 * Esqueleto de carga con el número REAL de columnas.
 *
 * Si el esqueleto tuviera tres columnas fijas y la tabla nueve, el contenido
 * saltaría al llegar — y ese salto es exactamente lo que el esqueleto existe
 * para evitar.
 */
export function TableSkeleton({
  columnas,
  filas = 6,
  conSeleccion = false,
}: {
  columnas: number
  filas?: number
  conSeleccion?: boolean
}) {
  return (
    <>
      {Array.from({ length: filas }, (_, indiceFila) => (
        <tr key={indiceFila} className="border-b border-border last:border-0" aria-hidden>
          {conSeleccion && (
            <td className="px-3">
              <div className="h-4 w-4 rounded bg-surface-2" />
            </td>
          )}
          {Array.from({ length: Math.max(1, columnas) }, (_, indiceColumna) => (
            <td key={indiceColumna} className={cn(TABLA.td)}>
              <div
                className={cn(
                  "h-2.5 animate-pulse rounded bg-surface-2",
                  "motion-reduce:animate-none",
                )}
                style={{ width: `${55 + ((indiceColumna * 17) % 40)}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}
