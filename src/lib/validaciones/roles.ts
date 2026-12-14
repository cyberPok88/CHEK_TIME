import { z } from "zod"

/**
 * VALIDACIONES DEL MÓDULO ROLES.
 *
 * ⚠️ La regla vive AQUÍ y en el formulario, igual que en la 0.9: la Server Action es la
 *    puerta y el formulario es la cortesía.
 *
 * ⚠️ La `clave` es INMUTABLE tras el alta: es la llave de `ux_roles_empresa_clave` y la del
 *    lookup de `fn_permisos_rol` / `guardar_permisos_rol`. Se normaliza una sola vez, aquí.
 */

/** Lo que acepta el índice único: minúsculas, números, guion y guion bajo. */
const CLAVE_VALIDA = /^[a-z0-9_-]+$/

/** Las CUATRO formas del eje 3. `roles_alcance_datos_check` acepta estas y ninguna más. */
const ALCANCES_VALIDOS = ["todos", "centro", "area", "propios"] as const

const alcanceSchema = z.enum(ALCANCES_VALIDOS, {
  errorMap: () => ({ message: "Elige el alcance de datos del rol" }),
})

/**
 * La clave, con su normalización. UN cuerpo para el alta y para el guardado.
 *
 * `trim().toLowerCase()` no es cosmética: `roles_clave_normalizada_check` rechaza cualquier fila
 * cuya clave no sea `lower(btrim(clave))`. Si las dos rutas normalizaran distinto, una guardaría
 * y la otra fallaría con el nombre de un constraint en la cara.
 */
const claveSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "La clave necesita al menos 2 caracteres")
  .max(50, "La clave admite 50 caracteres")
  .regex(CLAVE_VALIDA, "Sólo minúsculas, números, guion y guion bajo")

export const rolCrearSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del rol")
    .max(80, "El nombre admite 80 caracteres"),
  clave: claveSchema,
  descripcion: z
    .string()
    .trim()
    .min(1, "Escribe para qué sirve este rol")
    .max(500, "La descripción admite 500 caracteres"),
  alcance_datos: alcanceSchema,
})

/** Lo que recibe `crearRol` (Partes 3 y 5). */
export type RolCrearInput = z.infer<typeof rolCrearSchema>

/**
 * LO QUE ACEPTA EL GUARDADO DE LA MATRIZ.
 *
 * ⚠️ El esquema valida la FORMA, no el catálogo: no re-lista las 8 acciones. Esa lista vive en
 *    la tabla `acciones` y, para las columnas, en `ORDEN_ACCIONES`. Una tercera copia literal
 *    aquí sería la única que nadie actualiza; la base ya rechaza una acción inventada (22023).
 *
 * ⚠️ `permisos` es un ARREGLO de `{ href, acciones }` porque ésa es la forma que
 *    `guardar_permisos_rol` valida (G2) y la que `MapaPermisos` usa en memoria. Convertir a
 *    objeto y de vuelta es donde se pierde una acción al guardar (D5).
 */
export const permisosRolSchema = z.object({
  clave: claveSchema,
  alcance_datos: alcanceSchema,
  permisos: z
    .array(
      z.object({
        href: z
          .string()
          .trim()
          .min(1, "Una fila viaja sin ruta")
          .max(160, "La ruta es demasiado larga"),
        acciones: z
          .array(z.string().trim().min(1).max(24))
          .min(1, "Una ruta marcada sin acciones no se guarda")
          .max(8, "El catálogo tiene 8 acciones"),
      }),
    )
    .max(60, "El catálogo tiene 13 rutas: 60 es techo de seguridad"),
})

/** Lo que recibe `guardarPermisosRol` (Parte 4). */
export type PermisosRolInput = z.infer<typeof permisosRolSchema>

/**
 * El primer error, en texto: lo que se le muestra a la persona.
 *
 * Se re-exporta de `validaciones/auth` en vez de escribir una tercera copia: el cuerpo es el
 * mismo y un error de validación no debe sonar distinto según el módulo que lo reporte.
 */
export { primerError } from "@/lib/validaciones/auth"
