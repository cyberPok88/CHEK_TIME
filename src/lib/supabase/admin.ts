import { createClient } from "@supabase/supabase-js"

/**
 * Cliente de servicio. SALTA TODAS LAS POLITICAS POR FILA.
 *
 * Solo para procesos de servidor: tareas administrativas y migraciones. Nunca
 * para atender una peticion de usuario, porque ignora el aislamiento entre
 * empresas y devuelve datos de todos los clientes.
 */
export function crearClienteAdmin() {
  if (typeof window !== "undefined") {
    throw new Error(
      "El cliente admin no puede ejecutarse en el navegador: expone la llave de servicio.",
    )
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !llave) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.")
  }

  return createClient(url, llave, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}