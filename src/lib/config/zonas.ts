/**
 * LAS ZONAS HORARIAS DEL PRODUCTO (Guía 1.0).
 *
 * ⚠️ Antes vivían dentro de `onboarding-form.tsx`. Con el hub de catálogos las
 *    necesitan TRES consumidores —la identidad de la empresa, cada centro y el
 *    alta— y una lista copiada en cada uno acaba ofreciendo zonas distintas.
 *
 * ⚠️ Son nombres IANA reales: la función del alta las valida contra
 *    `pg_timezone_names` y rechaza cualquier otra, porque una zona inválida no
 *    rompe el alta — rompe el CÁLCULO de la jornada meses después.
 */

export type Zona = { valor: string; etiqueta: string }

export const ZONAS: readonly Zona[] = [
  { valor: "America/Mexico_City", etiqueta: "Centro — Ciudad de México" },
  { valor: "America/Monterrey", etiqueta: "Norte — Monterrey" },
  { valor: "America/Cancun", etiqueta: "Sureste — Cancún" },
  { valor: "America/Chihuahua", etiqueta: "Chihuahua" },
  { valor: "America/Hermosillo", etiqueta: "Sonora — Hermosillo" },
  { valor: "America/Mazatlan", etiqueta: "Pacífico — Mazatlán" },
  { valor: "America/Tijuana", etiqueta: "Frontera — Tijuana" },
]

/** La zona del producto cuando nadie eligió otra (es la que siembra la base). */
export const ZONA_POR_OMISION = "America/Mexico_City"

/**
 * El nombre legible de una zona. Cae al valor crudo si no está en la lista: una
 * zona que la app no conoce se muestra tal cual, nunca vacía.
 */
export function etiquetaZona(valor: string | null | undefined): string {
  if (!valor) return "—"
  return ZONAS.find((zona) => zona.valor === valor)?.etiqueta ?? valor
}
