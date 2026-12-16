import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaCorrecciones } from "@/components/correcciones/pantalla-correcciones"
import { cargarPantallaCorrecciones } from "@/lib/actions/correcciones"

export const metadata: Metadata = { title: "Correcciones" }

/**
 * CORRECCIONES — la página solo carga y monta (Regla 1 de la anatomía).
 *
 * ⚠️ Sin `ver` en la ruta, al sumidero: una bandeja vacía parecería «no hay
 *    correcciones» y sería mentira. El trabajador ve solo lo propio por RLS.
 */
export default async function CorreccionesPage() {
  const resultado = await cargarPantallaCorrecciones()
  if (!resultado.ok) redirect("/dashboard/sin-acceso")
  return <PantallaCorrecciones datos={resultado.data} />
}
