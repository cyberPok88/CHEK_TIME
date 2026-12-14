import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"

/**
 * Cliente de Supabase para Server Components y Server Actions.
 *
 * En Next.js 16 `cookies()` es asincrono: sin `await`, la lectura devuelve una
 * promesa y la sesion llega vacia sin lanzar ningun error.
 */
export async function crearClienteServidor() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !llave) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
        "Copialas de .env.example a .env.local.",
    )
  }

  const almacen = await cookies()

  return createServerClient(url, llave, {
    cookies: {
      getAll() {
        return almacen.getAll()
      },
      setAll(lista) {
        try {
          for (const { name, value, options } of lista) {
            almacen.set(name, value, options)
          }
        } catch {
          // Un Server Component no puede escribir cookies. No es un error: el
          // refresco del token ocurre en el proxy (Guia 0.5). Se ignora aqui
          // a proposito para no romper el render.
        }
      },
    },
  })
}