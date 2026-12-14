import { z } from "zod"

/**
 * VALIDACIONES DEL MÓDULO USUARIOS.
 *
 * ⚠️ La regla del alcance vive AQUÍ, no sólo en el formulario: la Server Action es la
 *    puerta y el formulario es la cortesía. Sin el campo que el alcance usa, la cuenta
 *    nace viendo CERO filas y nadie se entera (D14 del mapa).
 */
const uuid = z.string().uuid("Identificador inválido")

export const invitarSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(5, "Escribe el correo")
      .max(160, "Máximo 160 caracteres")
      .email("Ese correo no parece válido"),
    idRol: uuid,
    alcance: z.enum(["todos", "centro", "area", "propios"]),
    idCentro: uuid.nullish(),
    idArea: uuid.nullish(),
    idEmpleado: uuid.nullish(),
  })
  .superRefine((valor, contexto) => {
    if (valor.alcance === "centro" && !valor.idCentro) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idCentro"],
        message: "Un alcance por centro necesita un centro.",
      })
    }

    if (valor.alcance === "area" && !valor.idArea) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idArea"],
        message: "Un alcance por área necesita un área.",
      })
    }

    if (valor.alcance === "propios" && !valor.idEmpleado) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idEmpleado"],
        message: "Un alcance de solo lo propio necesita un empleado ligado.",
      })
    }
  })

export const cambiarRolSchema = z.object({
  ids: z.array(uuid).min(1, "Selecciona al menos una cuenta"),
  idRol: uuid,
})

export const cambiarEstadoSchema = z.object({
  ids: z.array(uuid).min(1, "Selecciona al menos una cuenta"),
  activo: z.boolean(),
})

export const archivarSchema = z.object({
  ids: z.array(uuid).min(1, "Selecciona al menos una cuenta"),
  archivar: z.boolean(),
})

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
