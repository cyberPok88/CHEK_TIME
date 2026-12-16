import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaMarcajes } from "@/components/marcajes/pantalla-marcajes"
import { cargarPantallaMarcajes } from "@/lib/actions/marcajes"

export const metadata: Metadata = { title: "Marcajes" }

/**
 * MARCAJES — la página sólo lee, decide la pestaña inicial y monta (Regla 1).
 *
 * ⚠️ `?pestana=` es el enlace profundo a Historial o Sin identificar; cualquier otro
 *    valor cae en Historial (no se inventan pestañas).
 *
 * ⚠️ Sin `ver` en la ruta, al sumidero: una tabla vacía parecería «no hay checadas» y
 *    sería mentira (la RLS puede estar ocultando lo que sí existe).
 */
export default async function MarcajesPage({
  searchParams,
}: {
  searchParams: Promise<{ pestana?: string }>
}) {
  const { pestana } = await searchParams
  const resultado = await cargarPantallaMarcajes()

  if (!resultado.ok) redirect("/dashboard/sin-acceso")

  return (
    <PantallaMarcajes
      datos={resultado.data}
      pestanaInicial={pestana === "sin-identificar" ? "sin-identificar" : "historial"}
    />
  )
}
