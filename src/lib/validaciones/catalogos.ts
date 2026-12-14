import { z } from "zod"
import { APLICA_A, PERIODOS_NOMINA, type ClaveCatalogo } from "@/types/catalogos"
import { ZONAS } from "@/lib/config/zonas"

/**
 * VALIDACIONES DEL HUB DE CATÁLOGOS (Guía 1.0).
 *
 * ⭐ Un esquema por catálogo, en UN MAPA indexado por la clave. La acción
 *    `guardarCatalogo` no tiene un `switch` de siete ramas: busca el esquema por
 *    la clave y valida. Es el mismo patrón de `ConfigCatalogo`.
 *
 * ⚠️ Las claves se normalizan aquí (trim + minúsculas) porque la base las exige
 *    así (`motivos_clave_normalizada_check`, `clave = lower(btrim(clave))`). Sin
 *    esto, «GERENCIA» no es que se vea feo: la base la rechaza con un 23514 que
 *    el usuario lee como un error incomprensible. Lección pagada en la 0.10.
 */

const claveNormalizada = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "La clave es muy corta")
  .max(40, "La clave es muy larga")
  .regex(/^[a-z0-9_]+$/, "Sólo minúsculas, números y guion bajo (_)")

const texto = (min: number, max: number, mensaje: string) =>
  z.string().trim().min(min, mensaje).max(max, "Es demasiado largo")

const numero = (min: number, max: number, mensaje: string) =>
  z.coerce
    .number({ invalid_type_error: "Escribe un número" })
    .int("Debe ser un número entero")
    .min(min, mensaje)
    .max(max, mensaje)

const zonaHoraria = z
  .string()
  .trim()
  .refine((valor) => ZONAS.some((zona) => zona.valor === valor), "Elige una zona horaria de la lista")

const fecha = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha (AAAA-MM-DD)")

const uuidOpcional = z
  .union([z.string().uuid(), z.literal(""), z.null()])
  .transform((valor) => (valor === "" || valor === null ? null : valor))

// ── C1 · Identidad de la empresa ──────────────────────────────────────────────
export const esquemaEmpresa = z.object({
  razon_social: texto(2, 200, "Escribe la razón social"),
  nombre_comercial: z
    .string()
    .trim()
    .max(200, "Es demasiado largo")
    .transform((valor) => (valor === "" ? null : valor))
    .nullable(),
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-ZÑ&0-9]{12,13}$/,
      "El RFC tiene 12 caracteres (persona moral) o 13 (persona física), sin guiones ni espacios",
    ),
  zona_horaria_default: zonaHoraria,
})

// ── C2 · Parámetros de la app ─────────────────────────────────────────────────
export const esquemaParametros = z.object({
  periodo_nomina: z.enum(
    PERIODOS_NOMINA.map((periodo) => periodo.valor) as [string, ...string[]],
    { errorMap: () => ({ message: "Elige el periodo de nómina" }) },
  ),
  dia_inicio_semana: numero(1, 7, "Del 1 (lunes) al 7 (domingo)"),
  tolerancia_entrada_min: numero(0, 60, "Entre 0 y 60 minutos"),
  tolerancia_salida_min: numero(0, 60, "Entre 0 y 60 minutos"),
  minutos_comida: numero(0, 180, "Entre 0 y 180 minutos"),
  conservacion_anios: numero(1, 10, "Entre 1 y 10 años"),
  requiere_doble_firma_horas_extra: z.coerce.boolean(),
})

// ── C3 · Centros de trabajo ───────────────────────────────────────────────────
export const esquemaCentro = z.object({
  clave: claveNormalizada,
  nombre: texto(2, 120, "Escribe el nombre del centro"),
  zona_horaria: zonaHoraria,
  direccion: z
    .string()
    .trim()
    .max(300, "Es demasiado larga")
    .transform((valor) => (valor === "" ? null : valor))
    .nullable(),
})

// ── C4 · Áreas ────────────────────────────────────────────────────────────────
export const esquemaArea = z.object({
  id_centro: z.string().uuid("Elige el centro"),
  nombre: texto(2, 120, "Escribe el nombre del área"),
})

// ── C5 · Días festivos ────────────────────────────────────────────────────────
export const esquemaFestivo = z.object({
  fecha,
  nombre: texto(2, 120, "Escribe el nombre del día festivo"),
  es_oficial: z.coerce.boolean(),
  id_centro: uuidOpcional,
})

// ── C6 · Motivos de incidencia ────────────────────────────────────────────────
export const esquemaMotivo = z.object({
  clave: claveNormalizada,
  nombre: texto(2, 120, "Escribe el nombre del motivo"),
  aplica_a: z
    .array(z.enum(APLICA_A.map((opcion) => opcion.valor) as [string, ...string[]]))
    .min(1, "Elige al menos un uso"),
  requiere_documento: z.coerce.boolean(),
  afecta_horas_extra: z.coerce.boolean(),
})

/**
 * EL MAPA: la clave del catálogo → su esquema.
 *
 * `reglas` no está porque es de sólo lectura: no hay nada que validar donde no
 * hay nada que escribir.
 */
export const ESQUEMAS = {
  empresa: esquemaEmpresa,
  parametros: esquemaParametros,
  centros: esquemaCentro,
  areas: esquemaArea,
  festivos: esquemaFestivo,
  motivos: esquemaMotivo,
} satisfies Record<Exclude<ClaveCatalogo, "reglas">, z.ZodTypeAny>

export type CatalogoEscribible = keyof typeof ESQUEMAS

/** El primer mensaje de error, en el idioma del usuario. */
export { primerError } from "@/lib/validaciones/auth"
