import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaProgramacion } from "@/components/turnos/pantalla-programacion"
import { cargarPantallaProgramacion } from "@/lib/actions/turnos"

export const metadata: Metadata = { title: "Programación semanal" }

/**
 * PROGRAMACIÓN — página delgada (Regla 1): carga la semana actual con su base de
 * empleados/centros/áreas/patrones y la monta. Sin `ver`, al sumidero.
 */
export default async function ProgramacionPage() {
  const resultado = await cargarPantallaProgramacion()

  if (!resultado.ok) redirect("/dashboard/sin-acceso")

  return <PantallaProgramacion datos={resultado.data} />
}
