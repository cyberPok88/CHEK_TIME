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
 *
 * ⚠️ Va pegada bajo el topbar (sticky top-14, z-20) y con fondo opaco: cuando la tabla
 *    de la pantalla scrollea, «Actualizar» y las demás acciones siguen a la vista. El
 *    topbar mide h-14; si cambia esa altura, este top-14 se queda desalineado.
 */
export function Toolbar({ acciones }: { acciones: ToolbarAction[] }) {
  if (acciones.length === 0) return null

  return (
    <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-border bg-surface-2 px-3 py-2 sm:px-4">
      {acciones.map((accion) => (
        <BotonBarra
          key={accion.id}
          id={accion.id}
          accion={accion.accion}
          label={accion.label}
          variant={accion.variant}
        />
      ))}

      <ContadorBarra total={acciones.length} />
    </div>
  )
}
