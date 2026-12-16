import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaDispositivos } from "@/components/dispositivos/pantalla-dispositivos"
import { cargarPantallaDispositivos } from "@/lib/actions/dispositivos"

export const metadata: Metadata = { title: "Dispositivos" }

/**
 * DISPOSITIVOS — la página solo carga, verifica y monta (Regla 1 de la anatomía).
 *
 * Sin `ver` en la ruta, al sumidero: un listado vacío parecería «no hay
 * dispositivos» y sería mentira (la RLS puede estar ocultando lo que sí existe).
 */
export default async function DispositivosPage() {
  const resultado = await cargarPantallaDispositivos()
  if (!resultado.ok) redirect("/dashboard/sin-acceso")
  return <PantallaDispositivos datos={resultado.data} />
}
