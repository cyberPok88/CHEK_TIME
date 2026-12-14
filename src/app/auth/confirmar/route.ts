import { NextResponse, type NextRequest } from "next/server"
import { crearClienteServidor } from "@/lib/supabase/server"

/**
 * RETORNO DE LOS ENLACES DEL CORREO.
 *
 * El correo no trae una sesion: trae un `code` de PKCE. Este handler lo canjea por
 * una sesion (que escribe las cookies) y manda al usuario a donde le toca.
 *
 * ⚠️ Sin este archivo, el enlace devuelve al `site_url` —la raiz—, la raiz manda al
 *    login y el codigo se pierde. Medido el 13 dic 2026 en la 0.5.
 *
 * ⚠️ Se enruta por `destino`, NO por `type`: `type` lo pone el proveedor de correo y
 *    cambia entre versiones (y a veces no llega); `destino` lo escribe la APP en el
 *    `redirectTo` que ella misma manda. Se obedece lo que pedimos nosotros.
 *
 * ⚠️ La ruta tiene que estar en RUTAS_PUBLICAS del proxy y las URLs en la
 *    `uri_allow_list` del proyecto (`GUIAS/11/docs/correo.md` §3).
 */

/** A dónde va un enlace de recuperación que ya no sirve. */
const RECUPERAR = "/login/recuperar?error=enlace"

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const destino = searchParams.get("destino") ?? ""

  if (!code) {
    // Sin código no hay nada que canjear: si venía a recuperar, a su pantalla.
    return NextResponse.redirect(
      destino === "reset" ? `${origin}${RECUPERAR}` : `${origin}/login?motivo=confirmacion`,
    )
  }

  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  // ── Recuperación: tiene SU pantalla y SU mensaje de error ────────────────────
  // Reusar el aviso de confirmación diría «no pudimos confirmar tu correo» a alguien
  // que nunca intentó confirmar nada.
  if (destino === "reset") {
    if (error) {
      console.error("[auth] enlace de recuperación:", error.message)
      return NextResponse.redirect(`${origin}${RECUPERAR}`)
    }
    return NextResponse.redirect(`${origin}/login/reset`)
  }

  if (error) {
    console.error("[auth] exchangeCodeForSession:", error.message)
    return NextResponse.redirect(`${origin}/login?motivo=confirmacion`)
  }

  // ── Cambio de correo: vuelve a la pantalla donde se pidió ────────────────────
  if (destino === "correo") {
    return NextResponse.redirect(`${origin}/dashboard/seguridad?correo=cambiado`)
  }

  // Confirmar la cuenta NO crea el perfil: eso pasa cuando el usuario decide
  // si es cliente nuevo (/onboarding) o si entro a una empresa (dashboard).
  const { data } = await supabase.rpc("obtener_sesion_completa")

  return NextResponse.redirect(`${origin}${data ? "/dashboard" : "/onboarding"}`)
}
