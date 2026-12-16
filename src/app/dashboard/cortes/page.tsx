import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaCortes } from "@/components/calculo/pantalla-cortes"
import { cargarPantallaCortes } from "@/lib/actions/calculo"

export const metadata: Metadata = { title: "Cálculo y cortes" }

/**
 * CORTES — la página solo carga y monta (Regla 1 de la anatomía).
 *
 * ⚠️ Sin `ver` en la ruta, al sumidero: un listado vacío parecería «no hay cortes» y
 *    sería mentira (la RLS puede estar ocultando lo que sí existe).
 */
export default async function CortesPage({ searchParams }: { searchParams: Promise<{ pestana?: string }> }) {
  const params = await searchParams
  const resultado = await cargarPantallaCortes(params?.pestana)
  if (!resultado.ok) redirect("/dashboard/sin-acceso")
  return <PantallaCortes datos={resultado.data} />
}
