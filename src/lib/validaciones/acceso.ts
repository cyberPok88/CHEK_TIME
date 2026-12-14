import { z } from "zod"
import { esquemaContrasena, esquemaCorreo } from "@/lib/validaciones/auth"

/**
 * VALIDACIONES DEL FLUJO DE ACCESO (Guía 0.11).
 *
 * ⚠️ No repite la política de contraseña ni la forma del correo: los IMPORTA de
 *    `validaciones/auth`, que es la fuente única desde la 0.5. Dos listas de
 *    requisitos se contradicen el día que cambie una — y el usuario ve el
 *    checklist en verde mientras el servidor le rechaza la contraseña.
 */

/** Pedir el enlace. Sólo el correo: no se confirma nada más. */
export const esquemaRecuperar = z.object({ email: esquemaCorreo })

/** Fijar la contraseña nueva, con la política del producto. */
export const esquemaRestablecer = z.object({ password: esquemaContrasena })

/** Cambiar el correo de una cuenta (Parte 4). El `id` es la cuenta que se opera. */
export const esquemaCambiarCorreo = z.object({
  id: z.string().uuid("Falta la cuenta que se quiere cambiar"),
  email: esquemaCorreo,
})

/** Generar un enlace de recuperación para una cuenta (Parte 4, sólo administrador). */
export const esquemaEnlaceRecuperacion = z.object({
  id: z.string().uuid("Falta la cuenta"),
})

/** El primer mensaje de error, en el idioma del usuario. */
export { primerError } from "@/lib/validaciones/auth"
