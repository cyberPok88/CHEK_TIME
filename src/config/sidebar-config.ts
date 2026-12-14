/**
 * DÓNDE UNA PANTALLA TRAE SU PROPIO MENÚ (Guía 1.0).
 *
 * ⭐ Cuando una ruta declara aquí su menú secundario, el **sidebar del Shell se
 *    contrae al rail de iconos** para dejarle el ancho al menú de la pantalla. Es lo
 *    que el dueño pidió para catálogos: «contraer el sidebar principal para mostrar
 *    el menú de los catálogos».
 *
 * ⚠️ Vive en código y no en la base a propósito: es presentación del Shell, no un
 *    dato del catálogo, y no hay columna que lo guarde. Mismo criterio que
 *    `toolbar-config.ts` y `espacios.ts`.
 *
 * ⚠️ Es una lista de PREFIJOS: `/dashboard/catalogos` cubre también
 *    `/dashboard/catalogos?catalogo=festivos`. Una ruta que no esté aquí NO contrae
 *    nada: el rail sigue como el usuario lo dejó.
 *
 * ⚠️ El tipo de los iconos NO vive aquí: la navegación agrupada es una pieza del kit
 *    (`components/ui/nav-agrupado.tsx`, promovida desde esta guía) y trae su propio
 *    `IconoMenu`. Este archivo sólo dice **dónde** hay menú secundario.
 */

export interface MenuSecundario {
  /** El prefijo de la ruta. */
  href: string
  /** El título del menú de la pantalla (para el `aria-label` del rail). */
  titulo: string
}

export const MENUS_SECUNDARIOS: readonly MenuSecundario[] = [
  { href: "/dashboard/catalogos", titulo: "Catálogos" },
]

/** ¿Esta ruta trae su propio menú? Si sí, el rail se contrae. */
export function menuSecundarioDe(ruta: string): MenuSecundario | null {
  const encontrado = MENUS_SECUNDARIOS.find(
    (menu) => ruta === menu.href || ruta.startsWith(`${menu.href}/`),
  )
  return encontrado ?? null
}
