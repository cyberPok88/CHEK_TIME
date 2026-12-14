import { z } from "zod"

/**
 * ESQUEMAS DE VALIDACION
 *
 * Todo lo que escribe el usuario pasa por aqui ANTES de tocar la red. La
 * validacion del servidor es la que manda (las Server Actions validan otra
 * vez), pero esta evita un viaje de ida y vuelta por un error de tecleo.
 */

/**
 * La politica de contrasenas vive en el Dashboard de Supabase, NO en este
 * archivo: quien llame al endpoint de registro fuera de la app se somete a
 * Supabase igual. Esto es un ESPEJO.
 *
 * ⚠️ Si cambias la politica en el Dashboard, cambiala aqui. Si se separan, el
 * usuario ve cinco requisitos en verde y el servidor le rechaza la contrasena
 * con un mensaje en ingles.
 *
 * Default del proyecto: 8 caracteres + mayuscula + minuscula + numero + simbolo.
 */
export interface RequisitoContrasena {
  id: string
  etiqueta: string
  prueba: (valor: string) => boolean
}

export const REQUISITOS_CONTRASENA: readonly RequisitoContrasena[] = [
  { id: "largo", etiqueta: "Al menos 8 caracteres", prueba: (v) => v.length >= 8 },
  { id: "mayuscula", etiqueta: "Una mayúscula", prueba: (v) => /[A-ZÁÉÍÓÚÑ]/.test(v) },
  { id: "minuscula", etiqueta: "Una minúscula", prueba: (v) => /[a-záéíóúñ]/.test(v) },
  { id: "numero", etiqueta: "Un número", prueba: (v) => /\d/.test(v) },
  { id: "simbolo", etiqueta: "Un símbolo", prueba: (v) => /[^A-Za-z0-9]/.test(v) },
]

/**
 * Una sola fuente para dos consumidores: el checklist que se pinta en vivo y
 * el validador. Si hubiera dos listas, un dia dirian cosas distintas y el
 * formulario quedaria verde con la contrasena rechazada.
 */
export function estadoContrasena(valor: string) {
  return REQUISITOS_CONTRASENA.map((r) => ({
    id: r.id,
    etiqueta: r.etiqueta,
    cumple: r.prueba(valor),
  }))
}

export const esquemaContrasena = z.string().superRefine((valor, ctx) => {
  for (const requisito of REQUISITOS_CONTRASENA) {
    if (!requisito.prueba(valor)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: requisito.etiqueta })
    }
  }
})

/**
 * El correo se normaliza (trim + minusculas) porque la base lo guarda en
 * minusculas y la invitacion se busca por correo: "Ana@A.mx" y "ana@a.mx" son
 * la misma persona, y sin normalizar el registro no encontraria su invitacion.
 */
export const esquemaCorreo = z
  .string()
  .trim()
  .toLowerCase()
  .email("Ese correo no tiene forma de correo")

export const esquemaNombre = z
  .string()
  .trim()
  .min(2, "Escribe tu nombre completo")
  .max(120, "El nombre es demasiado largo")

/**
 * El RFC de persona moral tiene 12 caracteres y el de persona fisica 13.
 * ⚠️ La AUTORIDAD es el CHECK de la base (longitud 12/13 y mayusculas). Este
 * espejo es un poco mas estricto (solo letras, numeros, Ñ y &) para atajar el
 * error de tecleo; si algun RFC valido no pasara, se relaja aqui.
 */
export const esquemaRfc = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-ZÑ&0-9]{12,13}$/,
    "El RFC debe tener 12 caracteres (persona moral) o 13 (persona física), sin guiones ni espacios",
  )

export const esquemaZonaHoraria = z
  .string()
  .trim()
  .min(1, "Elige una zona horaria")

/** Entrar. Sin reglas de fortaleza, a proposito. */
export const esquemaLogin = z.object({
  email: esquemaCorreo,
  /**
   * Solo se exige que no este vacia. Aplicar aqui la politica de fortaleza
   * dejaria FUERA a una cuenta creada antes de que la politica existiera: el
   * login no es el sitio para exigir requisitos, es el sitio para dejar entrar.
   */
  password: z.string().min(1, "Escribe tu contraseña"),
})

/** Crear cuenta. */
export const esquemaRegistro = z.object({
  nombreCompleto: esquemaNombre,
  email: esquemaCorreo,
  password: esquemaContrasena,
})

/** Alta de empresa. Los nombres son los de la RPC, no los del formulario. */
export const esquemaAltaEmpresa = z.object({
  razonSocial: z
    .string()
    .trim()
    .min(1, "Escribe la razón social de tu empresa")
    .max(200, "La razón social es demasiado larga"),
  rfc: esquemaRfc,
  nombreCentro: z
    .string()
    .trim()
    .min(1, "Ponle nombre a tu centro de trabajo")
    .max(80, "El nombre del centro es demasiado largo"),
  zonaHoraria: esquemaZonaHoraria,
})

/**
 * Aceptar una invitacion.
 * ⚠️ El CORREO no esta aqui: lo pone la invitacion. Si el usuario pudiera
 * mandarlo, el trigger buscaria una invitacion para otro correo y no la
 * encontraria — y el invitado se quedaria sin perfil sin saber por que.
 */
export const esquemaInvitacion = z.object({
  token: z.string().min(20, "El enlace de la invitación está incompleto"),
  nombreCompleto: esquemaNombre,
  password: esquemaContrasena,
})

/** El primer mensaje de error, en el idioma del usuario. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos."
}