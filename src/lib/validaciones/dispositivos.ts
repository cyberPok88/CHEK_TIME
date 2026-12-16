import { z } from "zod"

/**
 * VALIDACIONES DE DISPOSITIVOS (Guía 1.7).
 *
 * El NS se normaliza a mayúsculas/trim. La unicidad global y la inmutabilidad
 * las impone la base (M46); el esquema no repite esas reglas.
 */

const uuid = z.string().uuid("Identificador inválido")

const nombre = z
  .string()
  .trim()
  .min(1, "Escribe el nombre del dispositivo")
  .max(120, "El nombre admite 120 caracteres como máximo")

const identificador = z
  .string()
  .trim()
  .min(1, "Escribe el NS del reloj")
  .max(64, "El NS admite 64 caracteres como máximo")
  .transform((valor) => valor.toUpperCase())

export const crearDispositivoSchema = z.object({
  nombre,
  id_centro: uuid,
  identificador,
})

export const editarDispositivoSchema = z.object({
  id: uuid,
  nombre,
  id_centro: uuid,
})

export const accionDispositivoSchema = z.object({
  id: uuid,
})

export const cambiarEstadoDispositivoSchema = z.object({
  id: uuid,
  activo: z.boolean(),
})

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
