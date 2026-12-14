import type { Metadata } from "next"
import { PlaceholderModule } from "@/components/shell/placeholder-module"

export const metadata: Metadata = { title: "Cortes de periodo" }

/**
 * Placeholder declarado. Se sustituye por el CRUD de su módulo; al hacerlo, su
 * fila en `submodulos` pasa a disponible y el chip del menú lo dice sin código.
 */
export default function CortesPage() {
  return (
    <PlaceholderModule
      nombre="Cortes de periodo"
      modulo="Cálculo"
      href="/dashboard/cortes"
      estado="planificado"
    />
  )
}
