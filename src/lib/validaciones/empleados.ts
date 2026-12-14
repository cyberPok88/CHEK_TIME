import { z } from "zod"

/**
 * VALIDACIONES DEL PADRÓN (Guía 1.1).
 *
 * ⚠️ EL NÚMERO DE EMPLEADO TIENE DOS CANDADOS Y DICEN LO MISMO:
 *    este esquema y `empleados_numero_formato_check` (M18). Si se separan, el
 *    formulario deja pasar algo que la base rechaza — y el mensaje que llega a la
 *    pantalla es el de PostgreSQL, en inglés. Se escriben con el mismo regex.
 *
 * ⚠️ LA JORNADA NO SE VALIDA CONTRA UN NÚMERO FIJO: el tope legal cambia cada año
 *    (48 h en 2026 → 40 h en 2030) y lo impone `tr_validar_jornada_contrato` contra
 *    `reglas_jornada`. Aquí sólo se valida el rango absoluto de la columna (60..2880);
 *    repetir el tope del año en TypeScript sería una segunda fuente de la ley.
 */

const uuid = z.string().uuid("Identificador inválido")

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/

/** La fecha de hoy en la zona del producto: comparar con UTC adelanta un día. */
function hoyEnMexico(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

const fecha = (mensaje = "Elige una fecha") =>
  z.string().regex(FECHA_ISO, mensaje)

/** Texto que viaja a la base en mayúsculas y sin espacios sobrantes. */
const mayusculas = z
  .string()
  .trim()
  .transform((valor) => valor.toUpperCase())

/**
 * Un campo opcional que, cuando viene, cumple una forma; y que cuando viene
 * vacío se guarda como NULL y no como cadena vacía.
 */
function opcionalConForma(mensaje: string, revisar: (valor: string) => boolean) {
  return z
    .string()
    .trim()
    .transform((valor) => valor.toUpperCase())
    .refine((valor) => valor === "" || revisar(valor), mensaje)
    .transform((valor) => (valor === "" ? null : valor))
}

const CURP = /^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[0-9A-Z][0-9]$/
const RFC = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/
const NSS = /^[0-9]{11}$/

/** El número que se teclea en la pantalla del equipo: 1–32, sin espacios. */
export const NUMERO_EMPLEADO_REGEX = /^[A-Z0-9][A-Z0-9._-]{0,31}$/

export const numeroEmpleadoSchema = mayusculas.pipe(
  z
    .string()
    .min(1, "Escribe el número de empleado")
    .max(32, "El número admite 32 caracteres como máximo")
    .regex(
      NUMERO_EMPLEADO_REGEX,
      "Sólo mayúsculas, números, punto, guion o guion bajo: sin espacios ni acentos",
    ),
)

export const empleadoSchema = z.object({
  numero_empleado: numeroEmpleadoSchema,
  nombre: mayusculas.pipe(z.string().min(1, "Escribe el nombre").max(120)),
  apellido_paterno: mayusculas.pipe(z.string().min(1, "Escribe el apellido paterno").max(120)),
  apellido_materno: opcionalConForma("Ese apellido no es válido", (valor) => valor.length <= 120).nullish(),
  curp: opcionalConForma("La CURP debe tener 18 posiciones con el formato oficial", (valor) =>
    CURP.test(valor),
  ).nullish(),
  rfc: opcionalConForma("El RFC debe tener 12 o 13 posiciones", (valor) => RFC.test(valor)).nullish(),
  nss: opcionalConForma("El NSS son 11 dígitos", (valor) => NSS.test(valor)).nullish(),
  fecha_ingreso: fecha("Elige la fecha de ingreso").refine(
    (valor) => valor <= hoyEnMexico(),
    "La fecha de ingreso no puede ser futura",
  ),
  id_centro: uuid,
  id_area: uuid.nullish(),
})

/** Los datos de la edición: el número no viaja (M18 lo blinda en la base). */
export const editarEmpleadoSchema = empleadoSchema.omit({ numero_empleado: true }).extend({
  id: uuid,
})

export const contratoSchema = z
  .object({
    id_empleado: uuid,
    jornada_declarada_min: z.coerce
      .number()
      .int("La jornada se captura en minutos enteros")
      .min(60, "La jornada mínima es de 1 hora")
      .max(2880, "La jornada máxima que admite la base es de 48 horas semanales"),
    dias_laborables: z
      .array(z.coerce.number().int().min(0, "Día inválido").max(6, "Día inválido"))
      .min(1, "Elige al menos un día laborable")
      .max(7),
    tipo_jornada: z.enum(["diurna", "nocturna", "mixta"]),
    vigente_desde: fecha("Elige el inicio de la vigencia"),
    vigente_hasta: fecha("Elige el fin de la vigencia").nullish(),
  })
  .refine(
    (valor) => !valor.vigente_hasta || valor.vigente_hasta >= valor.vigente_desde,
    { path: ["vigente_hasta"], message: "El fin no puede ser anterior al inicio" },
  )

export const salarioSchema = z
  .object({
    id_empleado: uuid,
    importe_centavos: z.coerce
      .number()
      .int("El importe se guarda en centavos enteros")
      .min(0, "El importe no puede ser negativo"),
    periodicidad: z.enum(["hora", "dia", "semana", "quincena", "mes"]),
    confidencial: z.boolean(),
    vigente_desde: fecha("Elige el inicio de la vigencia"),
    vigente_hasta: fecha("Elige el fin de la vigencia").nullish(),
  })
  .refine(
    (valor) => !valor.vigente_hasta || valor.vigente_hasta >= valor.vigente_desde,
    { path: ["vigente_hasta"], message: "El fin no puede ser anterior al inicio" },
  )

/** Cerrar una vigencia es capturarle el final; no se edita el importe ni las horas. */
export const cerrarVigenciaSchema = z.object({
  tipo: z.enum(["contrato", "salario"]),
  id: uuid,
  vigente_hasta: fecha("Elige la fecha de cierre"),
})

export const archivarVigenciaSchema = z.object({
  tipo: z.enum(["contrato", "salario"]),
  id: uuid,
  archivar: z.boolean(),
})

export const cambiarEstadoSchema = z.object({
  id: uuid,
  estado: z.enum(["activo", "suspendido", "baja"]),
})

export const archivarEmpleadoSchema = z.object({
  id: uuid,
  archivar: z.boolean(),
})

/**
 * Ligar una cuenta que ya existe. `idEmpleado` viaja como `null` para desligarla.
 * ⚠️ La base exige `editar` en /dashboard/seguridad para tocar esta columna: la
 *    acción lo comprueba antes para no devolver un 42501 críptico.
 */
export const vincularEmpleadoSchema = z.object({
  id_usuario: uuid,
  id_empleado: uuid.nullish(),
})

export const crearCuentaSchema = z
  .object({
    id_empleado: uuid,
    email: z
      .string()
      .trim()
      .min(5, "Escribe el correo")
      .max(160, "Máximo 160 caracteres")
      .email("Ese correo no parece válido"),
    id_rol: uuid,
    alcance: z.enum(["todos", "centro", "area", "propios"]),
    id_centro: uuid.nullish(),
    id_area: uuid.nullish(),
  })
  .superRefine((valor, contexto) => {
    // Las mismas tres reglas que el alta de la 0.9: sin el campo que el alcance
    // usa, la cuenta nace viendo CERO filas y nadie se entera.
    if (valor.alcance === "centro" && !valor.id_centro) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["id_centro"],
        message: "Un alcance por centro necesita un centro.",
      })
    }

    if (valor.alcance === "area" && !valor.id_area) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["id_area"],
        message: "Un alcance por área necesita un área.",
      })
    }
  })

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
