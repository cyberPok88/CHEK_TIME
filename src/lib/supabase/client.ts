import { createBrowserClient } from "@supabase/ssr"

/**
 * Cliente de Supabase para el navegador.
 *
 * Singleton a proposito: dos instancias en la misma pestana compiten por el
 * refresco del token y producen cierres de sesion intermitentes.
 */
let instancia: ReturnType<typeof createBrowserClient> | null = null

export function crearClienteNavegador() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !llave) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
        "Copialas de .env.example a .env.local.",
    )
  }

  instancia ??= createBrowserClient(url, llave)
  return instancia
}