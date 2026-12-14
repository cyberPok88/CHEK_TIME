import type { Metadata } from "next"
import { PlaceholderModule } from "@/components/shell/placeholder-module"

export const metadata: Metadata = { title: "Reportes" }

/**
 * Placeholder declarado. Se sustituye por el CRUD de su módulo; al hacerlo, su
 * fila en `submodulos` pasa a disponible y el chip del menú lo dice sin código.
 */
export default function ReportesPage() {
  return (
    <PlaceholderModule
      nombre="Reportes"
      modulo="Reportería"
      href="/dashboard/reportes"
      estado="planificado"
    />
  )
}
