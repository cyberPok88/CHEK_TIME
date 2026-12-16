import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaTurnos } from "@/components/turnos/pantalla-turnos"
import { cargarPantallaTurnos } from "@/lib/actions/turnos"

export const metadata: Metadata = { title: "Turnos y horarios" }

/**
 * TURNOS — la página sólo carga y monta (Regla 1 de la anatomía).
 *
 * ⚠️ Sin `ver` en la ruta, al sumidero: una lista vacía parecería «no hay patrones» y
 *    sería mentira (la RLS puede estar ocultando lo que sí existe).
 */
export default async function TurnosPage() {
  const resultado = await cargarPantallaTurnos()

  if (!resultado.ok) redirect("/dashboard/sin-acceso")

  return <PantallaTurnos datos={resultado.data} />
}
