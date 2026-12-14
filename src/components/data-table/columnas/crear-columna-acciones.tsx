import { Button } from "@/components/ui/button"
import { TABLA } from "@/components/data-table/estilos-tabla"
import { cn } from "@/lib/utils"
import type { AccionFila, ColumnaTabla } from "@/types/table"

/**
 * La columna final de una lista: un botón por acción.
 *
 * Es una FÁBRICA porque el cuerpo son ~25 líneas de botones, estados y
 * `aria-label`: doce copias son doce oportunidades de olvidar uno.
 *
 * ⚠️ Qué acciones tiene una fila lo decide la PÁGINA (`obtenerAcciones`), no el
 *    kit: un corte cerrado no se reabre, un empleado activo no se archiva dos
 *    veces. El kit no conoce esas reglas.
 *
 * ⚠️ El `title` lleva la etiqueta Y el motivo: un botón apagado que sólo dice «Editar»
 *    obliga a adivinar por qué. El `aria-label` se queda con la etiqueta: el lector de
 *    pantalla ya anuncia «deshabilitado» y no necesita la explicación en cada celda.
 */
export function crearColumnaAcciones<T>({
  obtenerAcciones,
  id = "acciones",
}: {
  obtenerAcciones: (fila: T) => AccionFila[]
  id?: string
}): ColumnaTabla<T> {
  return {
    id,
    enableSorting: false,
    enableHiding: false,
    header: () => <span className="sr-only">Acciones</span>,
    cell: ({ row }) => {
      const acciones = obtenerAcciones(row.original).filter((accion) => accion.id)

      if (acciones.length === 0) {
        return <span className="text-xs text-muted-foreground">—</span>
      }

      return (
        <div className={TABLA.acciones}>
          {acciones.map((accion) => {
            const Icono = accion.icono

            return (
              <Button
                key={accion.id}
                variant="ghost"
                size="icon"
                disabled={accion.deshabilitada}
                onClick={(evento) => {
                  // Sin esto, el clic en la acción también dispara el de la fila.
                  evento.stopPropagation()
                  accion.onEjecutar()
                }}
                title={accion.motivo ? `${accion.etiqueta} — ${accion.motivo}` : accion.etiqueta}
                aria-label={accion.etiqueta}
                className={cn("h-7 w-7", accion.peligrosa && "text-destructive hover:text-destructive")}
              >
                <Icono aria-hidden className="h-3.5 w-3.5" />
              </Button>
            )
          })}
        </div>
      )
    },
  }
}
