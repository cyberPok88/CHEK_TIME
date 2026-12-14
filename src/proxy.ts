import { type NextRequest } from "next/server"
import { actualizarSesion } from "@/lib/supabase/proxy"

/**
 * Rutas accesibles SIN sesion.
 *
 * ⚠️ La raiz NO esta en este array a proposito y se evalua aparte con
 * igualdad exacta. Toda ruta empieza por "/", asi que meter "/" en una lista
 * que se recorre con startsWith haria publica la app ENTERA: /dashboard,
 * /dashboard/empleados y todo lo demas devolverian true, el bloqueo privado
 * quedaria inalcanzable y el proxy no protegeria nada.
 *
 * Ese error no se manifiesta al probar: compila, no lanza, y con sesion
 * activa la app se comporta normal. Solo aparece cuando alguien entra sin
 * sesion — es decir, en produccion.
 */
// ⚠️ "/auth" se agrega en la Parte 6: es el retorno del enlace de
// confirmacion, y quien lo abre TODAVIA no tiene sesion.
const RUTAS_PUBLICAS = ["/login", "/registro", "/invitacion", "/verificacion", "/auth"]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── ANEXO 0.7 · la ruta viaja al layout ──────────────────────────────────
  // Un layout no recibe `pathname`, y el guard de la 0.7 lo necesita para
  // decidir ANTES de renderizar. El proxy NO autoriza: sólo pasa un dato que ya
  // tiene. Quien decide es el servidor, con la sesión completa (decisión 7).
  // ⚠️ Se escribe ANTES de actualizarSesion(): esa función construye las
  //    respuestas con NextResponse.next({ request }) y ya trae las cookies
  //    renovadas; reemplazarlas perdería el refresco del token.
  request.headers.set("x-pathname", pathname)

  const { respuesta, claims } = await actualizarSesion(request)

  // Coincidencia exacta o subruta REAL: "/invitacion/abc12" si, "/loginx" no.
  const esPublica =
    pathname === "/" ||
    RUTAS_PUBLICAS.some(
      (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
    )

  if (esPublica) {
    // Solo la raiz redirige cuando hay sesion: "/" no tiene sentido para
    // alguien que ya entro.
    //
    // ⚠️ "/login" NO se redirige aqui, y es deliberado. getClaims() valida la
    // FIRMA, no comprueba que el usuario EXISTA: con un token viejo de un
    // usuario borrado, el proxy mandaria /login -> /dashboard y el layout
    // (que si consulta la base) devolveria /dashboard -> /login. Bucle
    // infinito de 307. Quien aleja a un usuario ya autenticado del login es
    // la PAGINA, y lo hace con datos.
    if (claims && pathname === "/") {
      return Response.redirect(new URL("/dashboard", request.url))
    }
    return respuesta
  }

  // Ruta privada sin sesion valida -> al login. No 403: no es un ataque, es
  // alguien que todavia no entro.
  if (!claims) {
    return Response.redirect(new URL("/login", request.url))
  }

  // IMPORTANTE: se retorna la respuesta de actualizarSesion, no una nueva.
  // Ya trae las cookies renovadas; una respuesta nueva las perderia y la
  // sesion se caeria sola al rato.
  return respuesta
}

export const config = {
  matcher: [
    // Todo excepto assets. Sin esta exclusion el proxy correria por cada
    // imagen, fuente y archivo CSS: miles de validaciones de token por
    // pagina, latencia pura en recursos que nunca piden autorizacion.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}

