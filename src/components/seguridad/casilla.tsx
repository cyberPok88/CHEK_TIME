"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

/**
 * LA CASILLA DE LA REJILLA — un checkbox accesible con sus TRES estados.
 *
 * ⚠️ Tres estados, y el tercero no es «apagada»: es NO APLICA. Se pinta deshabilitada CON
 *    MOTIVO, y el motivo va en el `title` y en el `aria-describedby`; NUNCA en la etiqueta,
 *    que dice qué permiso es («Empleados, Ver»), no por qué no se puede tocar.
 *
 * ⚠️ Un solo tamaño (16 px) y un solo cuerpo: la matriz pinta 104 casillas y un `<input>`
 *    repetido 104 veces deriva en la primera corrección.
 *
 * ⚠️ Sin `onCambiar` la casilla es de SÓLO LECTURA y se deshabilita. No es un descuido:
 *    un `checked` controlado sin `onChange` igual cambia de estado en el DOM al pulsarlo
 *    (React no reescribe el control hasta el siguiente render) y `readOnly` no existe para
 *    las casillas. Ver «Decisiones de diseño» de la guía.
 */

export function Casilla({
  marcada,
  deshabilitada = false,
  motivo,
  etiqueta,
  onCambiar,
}: {
  /** El rol tiene el permiso. */
  marcada: boolean
  /** «No aplica»: una regla del módulo apaga la celda (sin `ver` en la fila). */
  deshabilitada?: boolean
  /** Por qué no aplica. Va en el `title` y en el `aria-describedby`. */
  motivo?: string
  /** El nombre accesible de la casilla: «Empleados, Ver». */
  etiqueta: string
  /** Sin manejador la casilla queda en sólo lectura (Parte 2). */
  onCambiar?: (marcada: boolean) => void
}) {
  // 104 casillas en la misma pantalla necesitan ids únicos sin inventar un slug por celda.
  const idMotivo = useId()

  // `disabled` cubre los DOS casos en que la casilla no debe cambiar: la regla que la apaga
  // y la lectura sin manejador. El aspecto sí los distingue: «no aplica» va discontinuo.
  const operable = !deshabilitada && onCambiar !== undefined
  const descripcion = deshabilitada && motivo ? motivo : undefined

  return (
    <label
      className={cn(
        "group relative inline-flex h-[25px] w-[25px] items-center justify-center rounded-md",
        operable ? "cursor-pointer hover:bg-surface-2" : "cursor-default",
      )}
      title={descripcion}
    >
      <input
        type="checkbox"
        checked={marcada}
        disabled={!operable}
        onChange={onCambiar ? (evento) => onCambiar(evento.target.checked) : undefined}
        aria-label={etiqueta}
        aria-describedby={descripcion ? idMotivo : undefined}
        className="peer sr-only"
      />

      <span
        aria-hidden
        className={cn(
          "grid h-4 w-4 place-items-center rounded-[4px] border-[1.5px] bg-surface transition-colors",
          marcada ? "border-primary bg-primary" : "border-border",
          operable && !marcada && "group-hover:border-muted-foreground",
          deshabilitada &&
            (marcada
              ? "border-solid border-primary/55 bg-primary/55 opacity-95"
              : "border-dashed opacity-50"),
          "peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "h-2 w-1 -translate-y-px rotate-45 border-b-2 border-r-2 border-primary-fg transition-opacity",
            marcada ? "opacity-100" : "opacity-0",
          )}
        />
      </span>

      {descripcion && (
        <span id={idMotivo} className="sr-only">
          {descripcion}
        </span>
      )}
    </label>
  )
}
