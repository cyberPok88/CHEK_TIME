import type { Metadata } from "next"
import Link from "next/link"
import { PantallaAuth } from "@/components/auth/pantalla-auth"
import { RecuperarForm } from "@/components/auth/recuperar-form"

export const metadata: Metadata = { title: "Recuperar tu contraseña" }

/**
 * PEDIR EL ENLACE — pantalla pública.
 *
 * ⚠️ Vive bajo /login a propósito: el proxy resuelve subrutas reales de una ruta
 *    pública, así que esta pantalla nace pública SIN tocar RUTAS_PUBLICAS.
 */

/** El error que devuelve /auth/confirmar cuando el enlace ya no sirve. */
const ERRORES: Record<string, string> = {
  enlace: "Ese enlace ya se usó o venció. Pide uno nuevo y llega en un minuto.",
}

export default async function RecuperarPage({
  searchParams,
}: {
  // En Next 16 searchParams es una promesa.
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const avisoInicial = error ? (ERRORES[error] ?? null) : null

  return (
    <PantallaAuth
      titulo="Recuperar tu contraseña"
      descripcion="Escribe el correo de tu cuenta y te mandamos un enlace para elegir una nueva."
      pie={
        <Link href="/login" className="text-sm text-muted-foreground underline">
          Volver a entrar
        </Link>
      }
    >
      <RecuperarForm avisoInicial={avisoInicial} />
    </PantallaAuth>
  )
}
