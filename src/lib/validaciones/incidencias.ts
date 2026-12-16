import { z } from "zod"

/**
 * VALIDACIONES DE INCIDENCIAS Y CORRECCIONES (Guía 1.4).
 *
 * ⚠️ La base repite las reglas con CHECK/trigger. Si estas dos fuentes se
 *    separan, el formulario deja pasar algo que la base rechaza y el error
 *    llega en inglés. Las fechas son ISO corto y NUNCA se pasan por `Date` local.
 */

const uuid = z.string().uuid("Identificador inválido")
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const FECHA_HORA_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

const fechaISO = z
  .string()
  .regex(FECHA, "Fecha inválida (AAAA-MM-DD).")
  .refine((valor) => !Number.isNaN(new Date(`${valor}T00:00:00Z`).getTime()), "Fecha inválida.")

const fechaFiltro = z.string().regex(FECHA, "Fecha inválida.").or(z.literal(""))

/**
 * Acepta UUID, vacío o null. El modal manda `null` cuando no hay selección; los
 * filtros/listados pueden mandar "". Ambos se normalizan a null.
 */
const idOpcional = z
  .union([z.string().uuid("Identificador inválido."), z.literal(""), z.null()])
  .transform((valor) => (valor ? valor : null))

const motivoIncidencia = z
  .string()
  .trim()
  .min(1, "Escribe el motivo de la incidencia.")
  .max(500, "El motivo admite 500 caracteres como máximo.")

const motivoCorreccion = z
  .string()
  .trim()
  .min(10, "Explica qué pasó (mínimo 10 caracteres).")
  .max(500, "El motivo admite 500 caracteres como máximo.")

const horaLocal = z
  .union([z.string().trim(), z.null()])
  .refine((valor) => valor === null || valor === "" || FECHA_HORA_LOCAL.test(valor), "Hora inválida (AAAA-MM-DDTHH:mm).")
  .transform((valor) => (valor ? valor : null))

const tipoIncidencia = z.enum([
  "VACACIONES",
  "PERMISO",
  "INCAPACIDAD",
  "FALTA_JUSTIFICADA",
  "CAMBIO_TURNO",
])

const estadoIncidencia = z.enum(["registrada", "aprobada", "rechazada"])
const tipoCorreccion = z.enum(["AGREGAR_MARCAJE", "CORREGIR_HORA", "ANULAR_MARCAJE"])
const estadoCorreccion = z.enum(["solicitada", "aprobada", "rechazada"])
const accionResolucion = z.enum(["aprobar", "rechazar"])

// ── Incidencias ───────────────────────────────────────────────────────────────

const incidenciaBase = z.object({
  id_empleado: uuid,
  tipo: tipoIncidencia,
  fecha_inicio: fechaISO,
  fecha_fin: fechaISO,
  dia_completo: z.boolean().default(true),
  motivo: motivoIncidencia,
  id_motivo: idOpcional,
  con_goce: z.boolean().default(false),
})

type ConFechas = { fecha_inicio: string; fecha_fin: string }

function validarRango(valor: ConFechas, contexto: z.RefinementCtx) {
  if (valor.fecha_fin < valor.fecha_inicio) {
    contexto.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["fecha_fin"],
      message: "La fecha fin no puede ser anterior a la fecha de inicio.",
    })
  }
}

export const incidenciaSchema = incidenciaBase.superRefine(validarRango)

export const incidenciaEdicionSchema = incidenciaBase.extend({ id: uuid }).superRefine(validarRango)

export const resolverIncidenciaSchema = z.object({
  id: uuid,
  accion: accionResolucion,
})

export const filtrosIncidenciasSchema = z.object({
  busqueda: z.string().trim().max(120, "La búsqueda es demasiado larga").default(""),
  tipo: tipoIncidencia.or(z.literal("")).default(""),
  estado: estadoIncidencia.or(z.literal("")).default(""),
  desde: fechaFiltro.default(""),
  hasta: fechaFiltro.default(""),
  pagina: z.coerce
    .number()
    .int("La página es un número entero")
    .min(1, "La página empieza en 1")
    .max(100_000)
    .default(1),
})

// ── Correcciones ──────────────────────────────────────────────────────────────

const correccionBase = z.object({
  id_empleado: uuid,
  tipo: tipoCorreccion,
  fecha: fechaISO,
  id_marcaje: idOpcional,
  valor_propuesto: horaLocal,
  motivo: motivoCorreccion,
  id_motivo: idOpcional,
})

type CorreccionCondicional = {
  tipo: "AGREGAR_MARCAJE" | "CORREGIR_HORA" | "ANULAR_MARCAJE"
  id_marcaje: string | null
  valor_propuesto: string | null
}

function validarCorreccion(valor: CorreccionCondicional, contexto: z.RefinementCtx) {
  if (valor.tipo === "AGREGAR_MARCAJE") {
    if (valor.id_marcaje !== null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["id_marcaje"],
        message: "Para agregar un marcaje no debe elegir uno existente.",
      })
    }
    if (valor.valor_propuesto === null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["valor_propuesto"],
        message: "Indica la hora del marcaje que se agrega.",
      })
    }
  }

  if (valor.tipo === "CORREGIR_HORA") {
    if (valor.id_marcaje === null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["id_marcaje"],
        message: "Elige el marcaje que se va a corregir.",
      })
    }
    if (valor.valor_propuesto === null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["valor_propuesto"],
        message: "Indica la hora correcta.",
      })
    }
  }

  if (valor.tipo === "ANULAR_MARCAJE") {
    if (valor.id_marcaje === null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["id_marcaje"],
        message: "Elige el marcaje que se va a anular.",
      })
    }
    if (valor.valor_propuesto !== null) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["valor_propuesto"],
        message: "Anular un marcaje no lleva una hora propuesta.",
      })
    }
  }
}

export const correccionSchema = correccionBase.superRefine(validarCorreccion)

export const resolverCorreccionSchema = z.object({
  id: uuid,
  accion: accionResolucion,
})

export const filtrosCorreccionesSchema = z.object({
  busqueda: z.string().trim().max(120, "La búsqueda es demasiado larga").default(""),
  tipo: tipoCorreccion.or(z.literal("")).default(""),
  estado: estadoCorreccion.or(z.literal("")).default(""),
  desde: fechaFiltro.default(""),
  hasta: fechaFiltro.default(""),
  pagina: z.coerce
    .number()
    .int("La página es un número entero")
    .min(1, "La página empieza en 1")
    .max(100_000)
    .default(1),
})

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
