import type { TonoPildora } from "@/components/data-table/celdas/pildora"
import type { AlcanceDatos } from "@/types/auth"
import type { AccionClave } from "@/types/shell"

/**
 * CONTRATO DEL MÓDULO ROLES (Guía 0.10).
 *
 * ⚠️ `alcance_datos` del ROL no es decorativo: `puede_ver_empleado()` resuelve
 *    `coalesce(usuarios.alcance_datos, roles.alcance_datos)`. El rol es el alcance por
 *    defecto de todas sus cuentas: cambiarlo aquí mueve el eje 3 de gente que no se tocó.
 *
 * ⚠️ El predicado de «blindado» vive AQUÍ y en ningún otro archivo: `esRolBlindado()`.
 */

/** Las dos clases de rol que la pantalla pinta. «Blindado» es información, no un estado. */
export type TipoRol = "blindado" | "propio"

/**
 * Las 8 acciones del catálogo `acciones`.
 *
 * ⚠️ Se RE-EXPORTA el tipo de `@/types/shell` en vez de declarar otra unión con las mismas
 *    8 claves: dos uniones idénticas compilan y se desincronizan sin ruido.
 */
export type { AccionClave } from "@/types/shell"

/**
 * El orden de las COLUMNAS del editor.
 *
 * `ver` va primero porque es el interruptor maestro (D6) y la rejilla lo separa con un
 * borde; las otras siete, en el orden del mockup aprobado. La lectura de `acciones` las
 * devuelve alfabéticas: ese orden NO es el de la pantalla.
 */
export const ORDEN_ACCIONES: readonly AccionClave[] = [
  "ver",
  "crear",
  "editar",
  "borrar",
  "exportar",
  "invitar",
  "aprobar",
  "cerrar",
]

/** Una fila de la pestaña «Roles». */
export interface RolLista {
  id: string
  clave: string
  nombre: string
  /**
   * NULLABLE a propósito: M8 añadió la columna SIN `not null`, así que los cinco roles
   * sembrados la tienen vacía. El alta la exige; la lectura no inventa un texto.
   */
  descripcion: string | null
  es_sistema: boolean
  es_editable: boolean
  /** Nunca null: los cinco roles sembrados lo tienen. */
  alcance_datos: AlcanceDatos
  /** Se usa para ORDENAR la lista; no se expone en el alta (diferido declarado). */
  nivel_jerarquico: number
  /** Cuántas cuentas lo usan — de `contarUsuariosPorRol()` (0.9). Es el guard del borrado. */
  cuentas: number
}

export interface FiltrosRol {
  busqueda: string
  /** "" = todos · "blindado" · "propio". */
  tipo: string
}

export const FILTROS_ROL_VACIOS: FiltrosRol = {
  busqueda: "",
  tipo: "",
}

/**
 * La matriz en memoria: MISMA forma que el payload de `guardar_permisos_rol`
 * (`{ href, acciones }`), sin transformar. Un segundo formato obligaría a la Parte 4 a
 * deshacerlo antes de guardar, y ahí es donde se pierde `aprobar` (D5).
 */
export type MapaPermisos = Record<string, AccionClave[]>

/** Una ruta del catálogo, tal como la devuelve el árbol. */
export interface RutaArbol {
  id_submodulo: string
  href: string
  nombre: string
  orden: number
}

/** Un módulo con sus rutas: el grupo es `submodulos.id_modulo` a `modulos.nombre` (D10). */
export interface GrupoArbol {
  id_modulo: string
  modulo: string
  rutas: RutaArbol[]
}

/**
 * Las 13 rutas agrupadas por módulo.
 *
 * ⚠️ `submodulos` NO tiene `espacio` ni `es_activo`: el grupo sale de `id_modulo`, y
 *    filtrar por `estado_desarrollo` dejaría UNA fila de trece (D10).
 */
export type ArbolPermisos = GrupoArbol[]

/** Una fila de la rejilla 13 x 8: una ruta con las acciones que el rol tiene en ella. */
export interface FilaMatriz {
  id_submodulo: string
  href: string
  nombre: string
  id_modulo: string
  modulo: string
  acciones: AccionClave[]
}

/** Una acción del catálogo, con el nombre que se pinta en la cabecera de la rejilla. */
export interface AccionCatalogo {
  clave: AccionClave
  nombre: string
  es_peligrosa: boolean
}

/** Quién está mirando. La fila de su propio rol se marca con una píldora. */
export interface IdentidadRoles {
  usuario_id: string
  nombre: string
  rol_clave: string
}

/**
 * El guard de la UI, resuelto en el SERVIDOR.
 *
 * ⚠️ Las escrituras del módulo se gatean con `editar` en `/dashboard/seguridad`: es lo que
 *    exigen `roles_escritura` y `permisos_*_escritura`. La pantalla no pide un permiso que
 *    la base no exige (`crear` y `borrar` no están sembrados para nadie).
 */
export interface PermisosRoles {
  puede_editar: boolean
}

/** Lo que la pestaña necesita, en UNA sola lectura. */
export interface DatosPantallaRoles {
  identidad: IdentidadRoles
  permisos: PermisosRoles
  roles: RolLista[]
  arbol: ArbolPermisos
  acciones: AccionCatalogo[]
}

/** «Blindado» se lee como información: tono `info`. «Propio», como lo editable: `neutro`. */
export const TONO_TIPO: Record<TipoRol, TonoPildora> = {
  blindado: "info",
  propio: "neutro",
}

export const TEXTO_TIPO: Record<TipoRol, string> = {
  blindado: "Blindado",
  propio: "Propio",
}

/**
 * EL predicado del módulo: `es_sistema || !es_editable`.
 *
 * ⚠️ Uno solo, y recibe la forma mínima para que sirva sobre una fila de la lista, sobre el
 *    rol del panel o sobre lo que devuelva una acción. Tres copias del predicado son tres
 *    oportunidades de que «blindado» signifique dos cosas distintas.
 */
export function esRolBlindado(rol: { es_sistema: boolean; es_editable: boolean }): boolean {
  return rol.es_sistema || !rol.es_editable
}

/**
 * El filtro del módulo, como función pura.
 *
 * La usan la LECTURA (`listarRoles`, en el servidor) y la PESTAÑA (en memoria): una sola
 * definición de «coincide». Busca en nombre y clave, que es lo que promete el campo
 * («Buscar por nombre o clave»). La descripción no se busca: nadie recuerda una frase.
 */
export function filtrarRoles(roles: readonly RolLista[], filtros: FiltrosRol): RolLista[] {
  const texto = filtros.busqueda.trim().toLowerCase()

  return roles.filter((rol) => {
    if (texto && !rol.nombre.toLowerCase().includes(texto) && !rol.clave.toLowerCase().includes(texto)) {
      return false
    }
    if (filtros.tipo === "blindado" && !esRolBlindado(rol)) return false
    if (filtros.tipo === "propio" && esRolBlindado(rol)) return false
    return true
  })
}
