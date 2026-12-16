import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaIncidencias } from "@/components/incidencias/pantalla-incidencias"
import { cargarPantallaIncidencias } from "@/lib/actions/incidencias"

export const metadata: Metadata = { title: "Incidencias" }

/**
 * INCIDENCIAS — la página solo carga y monta (Regla 1 de la anatomía).
 *
 * ⚠️ Sin `ver` en la ruta, al sumidero: una bandeja vacía parecería «no hay
 *    incidencias» y sería mentira.
 */
export default async function IncidenciasPage() {
  const resultado = await cargarPantallaIncidencias()
  if (!resultado.ok) redirect("/dashboard/sin-acceso")
  return <PantallaIncidencias datos={resultado.data} />
}
