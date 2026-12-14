import { createHash, randomBytes } from "node:crypto"

/**
 * TOKEN DE INVITACIÓN.
 *
 * ⚠️ Sólo se guarda el HASH (`invitaciones.token_hash`). El token vive en el enlace y
 *    no se puede recuperar: es la credencial de esa persona.
 *
 * ⚠️ El hash debe coincidir EXACTAMENTE con `fn_consultar_invitacion`:
 *    sha256(convert_to(btrim(token), 'UTF8')) en hex. Si cambia, ningún enlace vivo valida.
 */

/** 192 bits de azar en base64url: no adivinable y seguro en una URL. */
export function generarToken(): string {
  return randomBytes(24).toString("base64url")
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex")
}

/** El enlace que el administrador copia y manda. */
export function enlaceDeInvitacion(token: string, origen: string): string {
  return `${origen.replace(/\/$/, "")}/invitacion/${token}`
}

/** La fecha de vencimiento, en ISO, a N días de hoy. */
export function venceEn(dias: number): string {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  return fecha.toISOString()
}
