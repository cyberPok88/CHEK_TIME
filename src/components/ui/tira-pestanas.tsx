"use client"

import { cn } from "@/lib/utils"

/**
 * LA TIRA DE PESTAÑAS — navegación entre secciones, no un filtro.
 *
 * ⭐ PROMOVIDA AL KIT (Guía 1.1, 13 Dic 2026). Nació en el módulo de seguridad (0.10) y la
 *    ficha del padrón es su **segundo consumidor real**: se mueve aquí para que los dos la
 *    **importen** en vez de copiarla. Es la misma lección del `NavAgrupado` en la 1.0 — un
 *    componente compartido se promueve por encima de la tentación de copiarlo.
 *
 * ⚠️ Antes esto era el `SegmentedControl` del kit de filtros: un `role="radiogroup"` con
 *    etiqueta «Vista» en mayúsculas, del tamaño de un filtro. Se leía como un filtro más,
 *    no como navegación.
 *
 * ⚠️ Y después fue sólo un subrayado: letra de 12.5 px y una línea de 2 px. El dueño lo
 *    dijo con precisión: «parece menos pestañas, ahora sólo texto ahí flotando». Tenía
 *    razón — un subrayado fino es texto sobre una línea, no una pestaña.
 *
 * ⚠️ ESTILO DE CARPETA: cada pestaña tiene cuerpo (`bg-surface-2`), borde y esquinas de
 *    arriba redondeadas; la activa cambia al fondo del panel y se come el borde inferior de
 *    la tira, así se funde con el contenido de abajo — que es lo que dice «estás aquí».
 *    El texto es de 15 px/600: no hay forma de leer una pestaña mini.
 *
 * ⚠️ El número de la cuenta es información VISUAL: va en `aria-hidden` para que el lector
 *    de pantalla anuncie la sección («Roles») y no «Roles 5».
 *
 * ⚠️ No se usa `aria-controls` a propósito: el panel de la pestaña inactiva no está montado,
 *    así que la referencia apuntaría a un id inexistente. El panel declara
 *    `role="tabpanel"` + `aria-labelledby` hacia su pestaña, que sí existe siempre.
 *
 * ⚠️ Es CONTROLADA: el valor vive en quien la usa. No guarda estado, no conoce su dominio y
 *    no sabe cuántas pestañas hay.
 */

export type PestanaSeccion = {
  valor: string
  etiqueta: string
  /** Cuántos elementos hay dentro. Se pinta como un contador discreto. */
  cuenta?: number
}

export function TiraPestanas({
  pestanas,
  valor,
  onCambiar,
  etiqueta,
  className,
}: {
  pestanas: readonly PestanaSeccion[]
  valor: string
  onCambiar: (valor: string) => void
  /** El nombre accesible del grupo: «Secciones de Usuarios y permisos». */
  etiqueta: string
  className?: string
}) {
  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      className={cn("flex items-end gap-1 border-b border-border px-3", className)}
    >
      {pestanas.map((pestana) => {
        const activa = pestana.valor === valor

        return (
          <button
            key={pestana.valor}
            type="button"
            role="tab"
            id={`pestana-${pestana.valor}`}
            aria-selected={activa}
            onClick={() => onCambiar(pestana.valor)}
            className={cn(
              // `-mb-px` + `border-b-transparent`: la activa se come el borde de la tira y
              // su fondo es el del contenido, así parece ABIERTA hacia el panel.
              "relative -mb-px inline-flex items-center gap-1.5 overflow-hidden rounded-t-lg border px-4 pb-[10px] pt-[9px]",
              "text-[15px] font-semibold transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
              activa
                ? // El «colorcito»: acento de 2 px con `before` (no cambia el alto), texto en el
                  // color de marca y la píldora teñida. La superficie sigue siendo la del panel:
                  // el color ACENTÚA la pestaña, no la separa del contenido.
                  // ⚠️ Era `hsl(var(--primary))`, pero los tokens de globals.css son oklch
                  // descompuesto (L C H): el acento salía blanco en oscuro. Con `bg-primary`
                  // vuelve a ser el token real (14 Dic 2026).
                  "border-border border-b-transparent bg-background text-primary before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-primary before:content-['']"
                : "border-border/60 border-b-transparent bg-surface-2 text-muted-foreground hover:bg-surface-2/60 hover:text-foreground",
            )}
          >
            {pestana.etiqueta}

            {pestana.cuenta !== undefined && (
              <span
                aria-hidden
                className={cn(
                  "rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums",
                  activa ? "bg-primary-bg text-primary" : "bg-background/70 text-muted-foreground",
                )}
              >
                {pestana.cuenta}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
