import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PantallaEmpleados } from "@/components/empleados/pantalla-empleados"
import { cargarPantallaEmpleados } from "@/lib/actions/empleados"

export const metadata: Metadata = { title: "Empleados" }

/**
 * EL PADRÓN — la página sólo carga y monta (Regla 1 de la anatomía).
 *
 * ⚠️ Es un Server Component: la lectura compuesta corre bajo la sesión del usuario y la RLS
 *    acota el resultado a lo que su alcance permite ver. Si la cuenta no tiene `ver` en la
 *    ruta, se manda al sumidero en vez de pintar una tabla vacía que parecería «no hay nadie».
 */
export default async function EmpleadosPage() {
  const resultado = await cargarPantallaEmpleados()

  if (!resultado.ok) redirect("/dashboard/sin-acceso")

  return <PantallaEmpleados datos={resultado.data} />
}
