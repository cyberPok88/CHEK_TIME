import { z } from "zod"

const fechaISO = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).")
  .refine((valor) => !Number.isNaN(new Date(`${valor}T00:00:00Z`).getTime()), "Fecha inválida.")

const textoOpcional = z.string().trim().max(200).optional().default("")

export const abrirCorteSchema = z
  .object({
    periodo_inicio: fechaISO,
    periodo_fin: fechaISO,
  })
  .refine((valor) => valor.periodo_fin >= valor.periodo_inicio, {
    message: "El fin del periodo no puede ser anterior al inicio.",
    path: ["periodo_fin"],
  })

export const reglaCalculoSchema = z
  .object({
    id_centro: z.string().uuid().nullable().optional().default(null),
    version: z.coerce.number().int().positive(),
    vigente_desde: fechaISO,
    vigente_hasta: fechaISO.nullable().optional().default(null),
    es_activa: z.boolean().default(true),
    descuento_desde: z.enum(["inicio_programado", "umbral"]).default("inicio_programado"),
    tnt_habilitado: z.boolean().default(false),
    tnt_minutos_umbral: z.coerce.number().int().min(0).nullable().optional().default(null),
    tnt_factor: z.coerce.number().positive().nullable().optional().default(null),
    redondeo_minutos: z.coerce.number().int().min(0).max(1440).default(0),
    tolerancia_entrada_min: z.coerce.number().int().min(0).nullable().optional().default(null),
    tolerancia_salida_min: z.coerce.number().int().min(0).nullable().optional().default(null),
    minutos_comida: z.coerce.number().int().min(0).nullable().optional().default(null),
    tratamiento_festivo: z.enum(["no_laborable", "laborable", "descanso_obligatorio"]).default("no_laborable"),
  })
  .superRefine((valor, ctx) => {
    if (valor.vigente_hasta !== null && valor.vigente_hasta < valor.vigente_desde) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "La vigencia termina antes de empezar.", path: ["vigente_hasta"] })
    }
    if (valor.tnt_habilitado) {
      if (valor.tnt_minutos_umbral === null || valor.tnt_minutos_umbral === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Indica el umbral de TNT en minutos.", path: ["tnt_minutos_umbral"] })
      }
      if (valor.tnt_factor === null || valor.tnt_factor === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Indica el factor de TNT.", path: ["tnt_factor"] })
      }
    }
  })

export const filtrosCortesSchema = z.object({
  periodo_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  periodo_fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  estado: z.enum(["todos", "abierto", "cerrado", "anulado"]).default("todos"),
})

export const filtrosReglasSchema = z.object({
  id_centro: z.string().uuid().optional().or(z.literal("")),
  version: z.string().regex(/^\d*$/, "Versión inválida.").optional().or(z.literal("")),
  es_activa: z.enum(["todas", "activas", "inactivas"]).default("activas"),
})

export const filtrosPercepcionesSchema = z.object({
  id_empleado: z.string().uuid().optional().or(z.literal("")),
  concepto: z.enum(["todos", "SUELDO", "HORA_EXTRA_DOBLE", "HORA_EXTRA_TRIPLE", "PRIMA_DOMINICAL", "DESCUENTO_RETARDO", "DESCUENTO_FALTA", "TNT"]).default("todos"),
  periodo_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  periodo_fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
})

export const corteIdSchema = z.object({ id: z.string().uuid() })
export const reglaIdSchema = z.object({ id: z.string().uuid() })
export const motivoAnulacionSchema = z.object({ motivo: textoOpcional.default("Anulación de corte") })

export const filaDetalleSchema = z.object({
  id_empleado: z.string().uuid(),
  fecha: fechaISO,
  id_patron: z.string().uuid().nullable(),
  id_regla_calculo: z.string().uuid().nullable(),
  jornada_declarada_min: z.number().int().min(0),
  minutos_ordinarios: z.number().int().min(0),
  minutos_extra: z.number().int().min(0),
  minutos_retardo: z.number().int().min(0),
  es_falta: z.boolean(),
  estado_dia: z.enum(["LABORADO", "FALTA", "DESCANSO", "FESTIVO", "VACACIONES", "PERMISO", "INCAPACIDAD", "SIN_PROGRAMACION"]),
})

export const filaPercepcionSchema = z.object({
  id_empleado: z.string().uuid(),
  concepto: z.enum(["SUELDO", "HORA_EXTRA_DOBLE", "HORA_EXTRA_TRIPLE", "PRIMA_DOMINICAL", "DESCUENTO_RETARDO", "DESCUENTO_FALTA", "TNT"]),
  importe_centavos: z.number().int().refine((v) => v !== 0, "El importe no puede ser cero."),
  minutos_base: z.number().int().min(0),
  factor: z.number().positive(),
})

export const guardadoCorteSchema = z.object({
  detalle: z.array(filaDetalleSchema).min(1, "El corte necesita al menos una fila de detalle."),
  percepciones: z.array(filaPercepcionSchema).default([]),
})

export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Datos inválidos."
}
