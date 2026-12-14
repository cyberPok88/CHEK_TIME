import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

/**
 * Cliente de Supabase para el Edge. Uso EXCLUSIVO en src/proxy.ts.
 *
 * Renueva el access token si esta por vencer y devuelve los claims ya
 * validados. No consulta a Auth por HTTP: getClaims() verifica la firma del
 * JWT localmente con las llaves publicas del proyecto.
 *
 * NO usar en Server Components ni en Client Components: cada uno tiene su
 * propio cliente (server.ts y client.ts) porque el manejo de cookies cambia
 * segun el runtime.
 */
export async function actualizarSesion(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !llave) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
        "El proxy corre en todas las rutas: sin ellas la app no arranca.",
    )
  }

  // La response se reconstruye dentro de setAll: las cookies renovadas tienen
  // que viajar en la RESPUESTA o el navegador conserva el token viejo.
  let respuesta = NextResponse.next({ request })

  const supabase = createServerClient(url, llave, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        // Doble destino, y los dos hacen falta:
        //   1. request.cookies -> los Server Components del MISMO request leen
        //      el token nuevo sin volver a pedirlo.
        //   2. respuesta.cookies -> el navegador reemplaza su token viejo.
        // @supabase/ssr 0.6.1: setAll NO recibe un segundo parametro
        // `headers`. Pasarlo rompe tsc.
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        )
        respuesta = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, options),
        )
      },
    },
  })

  // Nada de codigo entre createServerClient y getClaims(): cualquier sentencia
  // intermedia es una oportunidad de que el token se lea antes de renovarse.
  //
  // NUNCA getSession(): lee la cookie SIN validar nada. Un atacante que la
  // manipula obtiene una sesion falsa.
  const { data } = await supabase.auth.getClaims()

  return { respuesta, claims: data?.claims ?? null }
}