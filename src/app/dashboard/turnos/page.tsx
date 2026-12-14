import type { Metadata } from "next"
import { PlaceholderModule } from "@/components/shell/placeholder-module"

export const metadata: Metadata = { title: "Turnos y horarios" }

/**
 * Placeholder declarado. Se sustituye por el CRUD de su módulo; al hacerlo, su
 * fila en `submodulos` pasa a disponible y el chip del menú lo dice sin código.
 */
export default function TurnosPage() {
  return (
    <PlaceholderModule
      nombre="Turnos y horarios"
      modulo="Tiempo"
      href="/dashboard/turnos"
      estado="planificado"
    />
  )
}
