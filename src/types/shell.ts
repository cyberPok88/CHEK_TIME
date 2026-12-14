import type { LucideIcon } from "lucide-react"

/**
 * CONTRATO DEL SHELL — lo que la base entrega y lo que el menú dibuja.
 *
 * ⚠️ Este archivo NO declara paletas ni modos: el dueño del eje visual es
 *    `src/lib/config/tema.ts`. Un segundo `TemaValue` aquí sería una copia que
 *    se desincroniza sin ruido.
 */

/**
 * Los 3 valores del CHECK de `submodulos.estado_desarrollo`.
 *
 * ⚠️ No existe `en_construccion`: el CHECK de la 0.4 acepta exactamente estos
 *    tres. Un valor inventado no falla en TypeScript — falla al insertarlo.
 */
export type EstadoDesarrollo = "planificado" | "en_desarrollo" | "disponible"

/**
 * Una fila del catálogo, ya acotada a lo que el rol puede navegar.
 *
 * La produce el layout con UNA consulta (submodulos ⋈ modulos) filtrada por los
 * href de `obtener_sesion_completa()`. Los nombres son los de las columnas: no
 * se traducen ni se "mejoran".
 */
export interface FilaCatalogo {
  /** uuid del módulo: la clave de agrupación. Nunca su nombre. */
  id_modulo: string
  modulo_clave: string
  modulo_nombre: string
  modulo_orden: number
  /** clave del submódulo: lo que resuelve el icono en `icon-map`. */
  clave: string
  nombre: string
  href: string
  orden: number
  estado_desarrollo: EstadoDesarrollo
  /** Hoy llega null en las 24 filas. El diccionario resuelve por `clave`. */
  icono: string | null
}

/** Un enlace del menú, ya resuelto para pintarse. */
export interface NavItem {
  clave: string
  nombre: string
  href: string
  estado: EstadoDesarrollo
}

/** Un grupo del menú: un espacio de trabajo con sus pantallas. */
export interface NavGrupo {
  /** Id del grupo: el espacio de trabajo, o «otros» si la pantalla no tiene. */
  id: string
  clave: string
  nombre: string
  items: NavItem[]
}

/**
 * Las 8 claves de `acciones` sembradas en la 0.4.
 *
 * `ver` está porque existe en el catálogo, no porque sea un botón.
 */
export type AccionClave =
  | "ver"
  | "crear"
  | "editar"
  | "borrar"
  | "exportar"
  | "aprobar"
  | "cerrar"
  | "invitar"

/** Las variantes reales de `Button` (Guía 0.1). */
export type ToolbarVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link"

/**
 * Una acción declarada por la barra de una ruta.
 *
 * `accion` es lo que la 0.7 cruza contra `permisos_acciones`: por eso se declara
 * desde ahora, aunque en la 0.6 el botón se pinte deshabilitado.
 */
export interface ToolbarAction {
  id: string
  label: string
  accion: AccionClave
  variant: ToolbarVariant
  icono: LucideIcon
}
