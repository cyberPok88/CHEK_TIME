import { BotonBarra, ContadorBarra } from "@/components/shell/boton-barra"
import type { ToolbarAction } from "@/types/shell"

/**
 * Barra de acciones de la pantalla actual.
 *
 * ⚠️ Recibe las acciones YA FILTRADAS por permiso: el cruce con el RBAC lo hace el
 *    layout en el servidor (Guía 0.7).
 *
 * ⚠️ Y sigue siendo de SERVIDOR: solo la hoja (BotonBarra) es cliente, porque es la
 *    única que necesita el registro. Así el layout —con sus cuatro guardas— no entra
 *    al bundle de cliente.
 */
export function Toolbar({ acciones }: { acciones: ToolbarAction[] }) {
  if (acciones.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2/60 px-3 py-2 sm:px-4">
      {acciones.map((accion) => (
        <BotonBarra
          key={accion.id}
          accion={accion.accion}
          label={accion.label}
          variant={accion.variant}
        />
      ))}

      <ContadorBarra total={acciones.length} />
    </div>
  )
}
