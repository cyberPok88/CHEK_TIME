import { z } from "zod"

import { PUNTOS_PATRON } from "@/types/marcajes"

/**
 * VALIDACIONES DE MARCAJES (Guía 1.3).
 *
 * ⚠️ Los mensajes son los que ve RH. La base repite las reglas (CHECK/RPC) como segundo
 *    candado; si estas dos fuentes se separan, el formulario deja pasar algo que la base
 *    rechaza y el error llega en inglés.
 *
 * ⚠️ `numero` se normaliza igual que en `fn_ingesta_lector` y `fn_vincular_huerfanas`:
 *    `upper(btrim())`. Sin eso, el número del equipo no coincide con el del padrón.
 */

const uuid = z.string().uuid("Identificador inválido")
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
const fechaOFiltro = z.string().regex(FECHA_ISO, "Fecha inválida").or(z.literal(""))

const numero = z
  .string()
  .trim()
  .min(1, "Escribe el número que mandó el reloj")
  .max(32, "El número admite 32 caracteres como máximo")
  .transform((valor) => valor.toUpperCase())

const tiposEnum = z.enum(["ENTRADA", "SALIDA_COMER", "REGRESO_COMER", "SALIDA"])

/**
 * Vincular (o asignar) las checadas de un número.
 *
 * ⚠️ `confirmado` es la confirmación de RN-5: si el número YA está en el padrón, el
 *    servidor no liga nada sin ella, aunque la UI olvide preguntarlo.
 */
export const vincularHuerfanaSchema = z
  .object({
    numero,
    idEmpleado: uuid.nullish(),
    origen: z.enum(["asignar", "alta"]).default("asignar"),
    confirmado: z.boolean().default(false),
  })
  .superRefine((valor, contexto) => {
    if (valor.origen === "asignar" && !valor.idEmpleado) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idEmpleado"],
        message: "Elige a quién asignar las checadas.",
      })
    }
  })

/** Ignorar: exige un motivo legible de 3 a 200 caracteres (R7). */
export const ignorarHuerfanaSchema = z.object({
  numero,
  motivo: z
    .string()
    .trim()
    .min(3, "Escribe el motivo (mínimo 3 caracteres)")
    .max(200, "El motivo admite 200 caracteres como máximo"),
})

/** El patrón de N puntos: 2, 4, 6, 8, 10 o 12; la sucursal exige su centro. */
export const patronMarcajeSchema = z
  .object({
    ambito: z.enum(["empresa", "sucursal"]),
    idCentro: uuid.nullish(),
    puntos: z.coerce
      .number()
      .int("Los puntos son un número entero")
      .refine((valor) => PUNTOS_PATRON.includes(valor), "Elige un patrón de 2, 4, 6, 8, 10 o 12 puntos"),
  })
  .superRefine((valor, contexto) => {
    if (valor.ambito === "sucursal" && !valor.idCentro) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idCentro"],
        message: "Elige la sucursal a la que aplica el patrón.",
      })
    }
  })

/** Los filtros del historial + la página (paginación en servidor). */
export const filtrosMarcajeSchema = z.object({
  busqueda: z.string().trim().max(120, "La búsqueda es demasiado larga").default(""),
  desde: fechaOFiltro.default(""),
  hasta: fechaOFiltro.default(""),
  tipos: z.array(tiposEnum).max(4).default([]),
  id_centro: uuid.or(z.literal("")).default(""),
  id_canal: uuid.or(z.literal("")).default(""),
  solo_baja: z.boolean().default(false),
  pagina: z.coerce
    .number()
    .int("La página es un número entero")
    .min(1, "La página empieza en 1")
    .max(100_000)
    .default(1),
})

/**
 * El JSON de `scripts/reloj-isapi/leer.mjs padron`.
 *
 * ⚠️ El archivo dice `total` y trae `usuarios`; la herramienta hoy pide UNA sola página
 *    (maxResults 30, sin paginar). El cruce de I14 comprueba `total === usuarios.length`
 *    y avisa si no: sin eso, un equipo de 40 personas parecería de 30.
 */
export const padronUsuarioSchema = z
  .object({
    empleado: z.string().trim().min(1, "Cada usuario necesita su número").max(32),
    nombre: z.string().max(200).nullable().optional(),
    valido: z.boolean().optional(),
    desde: z.string().nullable().optional(),
    hasta: z.string().nullable().optional(),
    huellas: z.number().optional(),
    tarjetas: z.number().optional(),
    tipo: z.string().nullable().optional(),
  })
  .passthrough()

export const padronArchivoSchema = z
  .object({
    total: z.number().int().nonnegative("El total no puede ser negativo"),
    usuarios: z.array(padronUsuarioSchema).max(5000, "El padrón del equipo admite hasta 5000 usuarios"),
  })
  .passthrough()

/** El primer error, en texto: lo que se le muestra a la persona. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}
