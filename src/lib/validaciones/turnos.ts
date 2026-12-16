import { z } from "zod"

/**
 * VALIDACIONES DE TURNOS Y PROGRAMACIÓN (Guía 1.2).
 *
 * ⚠️ Los mensajes son los que ve RH/supervisor. La base repite las reglas (CHECK,
 *    EXCLUDE y UNIQUE) como segundo candado; si estas dos fuentes se separan, el
 *    formulario deja pasar algo que la base rechaza.
 *
 * ⚠️ La clave se normaliza a minúsculas: `patrones_turno_clave_normalizada_check`
 *    exige `clave = lower(btrim(clave))`.
 */

const uuid = z.string().uuid("Identificador inválido")
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
const fechaISO = z.string().regex(FECHA_ISO, "Fecha inválida")

export const idTurnoSchema = uuid

export const patronTurnoSchema = z.object({
  clave: z
    .string()
    .trim()
    .min(1, "Escribe la clave del turno")
    .max(60, "La clave admite 60 caracteres como máximo")
    .transform((valor) => valor.toLowerCase()),
  nombre: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del turno")
    .max(120, "El nombre admite 120 caracteres como máximo"),
  ciclo_minutos: z.coerce
    .number()
    .int("El ciclo es un número entero de minutos")
    .refine(
      (valor) => valor === 1440 || valor === 10080,
      "Elige un ciclo diario (1440) o semanal (10080)",
    ),
  ancla: z.string().min(1, "Elige la fecha y hora de ancla"),
  es_activo: z.boolean().default(true),
})

export const segmentoPatronSchema = z.object({
  tipo: z.enum(["JORNADA", "DESCANSO_NO_PAGADO", "DESCANSO_ENTRE_JORNADAS"]),
  inicio_minuto: z.coerce
    .number()
    .int("El inicio es un número entero de minutos")
    .min(0, "El inicio no puede ser negativo")
    .max(10079, "El inicio debe caer dentro del ciclo"),
  duracion_minutos: z.coerce
    .number()
    .int("La duración es un número entero de minutos")
    .min(1, "La duración debe ser mayor que cero")
    .max(10080, "La duración no puede superar el ciclo"),
})

/**
 * Patrón + segmentos: se capturan y guardan como una unidad.
 *
 * Validaciones que la base también hace: al menos una JORNADA, sin traslapes
 * (`patron_segmentos_tramo_excl`) y cada tramo dentro del ciclo.
 */
export const patronConSegmentosSchema = patronTurnoSchema
  .extend({
    segmentos: z.array(segmentoPatronSchema).min(1, "Agrega al menos un segmento"),
  })
  .superRefine((valor, contexto) => {
    if (!valor.segmentos.some((segmento) => segmento.tipo === "JORNADA")) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["segmentos"],
        message: "Agrega al menos una JORNADA",
      })
    }

    const ordenados = [...valor.segmentos].sort((a, b) => a.inicio_minuto - b.inicio_minuto)
    ordenados.forEach((segmento, indice) => {
      if (segmento.inicio_minuto + segmento.duracion_minutos > valor.ciclo_minutos) {
        contexto.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["segmentos"],
          message: "Un segmento sale del ciclo del turno",
        })
      }
      const anterior = ordenados[indice - 1]
      if (anterior && segmento.inicio_minuto < anterior.inicio_minuto + anterior.duracion_minutos) {
        contexto.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["segmentos"],
          message: "Los segmentos no pueden traslaparse",
        })
      }
    })
  })

export const actualizarPatronSchema = z.intersection(
  z.object({ id: uuid }),
  patronConSegmentosSchema,
)

export const asignarProgramacionSchema = z.object({
  id_empleado: uuid,
  fecha: fechaISO,
  id_patron: uuid,
  nota: z.string().trim().max(200, "La nota admite 200 caracteres como máximo").optional().default(""),
})

export const editarProgramacionSchema = z.object({
  id: uuid,
  id_patron: uuid,
  nota: z.string().trim().max(200, "La nota admite 200 caracteres como máximo").optional().default(""),
})

export const desasignarProgramacionSchema = z.object({
  id: uuid,
})

export const filtrosProgramacionSchema = z
  .object({
    inicio: fechaISO,
    fin: fechaISO,
    idCentro: uuid.or(z.literal("")).default(""),
    idArea: uuid.or(z.literal("")).default(""),
    idEmpleado: uuid.or(z.literal("")).default(""),
    idPatron: uuid.or(z.literal("")).default(""),
  })
  .superRefine((valor, contexto) => {
    if (valor.inicio > valor.fin) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fin"],
        message: "La fecha final debe ser igual o posterior a la inicial",
      })
    }
  })

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
