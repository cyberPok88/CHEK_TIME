"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { rangoDePagina } from "@/lib/tabla"
import { DataTable } from "@/components/data-table/data-table"
import { FiltrosRoles } from "@/components/seguridad/filtros-roles"
import { PanelPermisos } from "@/components/seguridad/panel-permisos"
import { crearColumnasRoles } from "@/components/seguridad/columnas-roles"
import {
  FILTROS_ROL_VACIOS,
  filtrarRoles,
  type DatosPantallaRoles,
  type FiltrosRol,
  type RolLista,
} from "@/types/roles"

/**
 * LA PESTAÑA ROLES — contenedor de estado de UI.
 *
 * ⚠️ Aquí no se consulta nada: las filas, el árbol y las 8 acciones vienen en UNA lectura
 *    (`cargarPantallaRoles`). Filtrar y paginar es trabajo de memoria (plan §4.1).
 *
 * ⚠️ La tabla NO tiene casillas de selección: los roles se operan de uno en uno y el borrado
 *    masivo invita al error (plan §1). El estado que la anatomía llama «selección» se
 *    materializa como la FILA que se opera (`rolEnPanel`), no como un arreglo.
 *
 * ⚠️ El panel de permisos se monta ENCIMA de la lista: abrirlo no la desmonta y cerrarlo no
 *    pierde filtros ni página. `rolEnPanel` guarda la FILA, no su clave: el panel necesita
 *    nombre, tipo y alcance sin una segunda lectura.
 *
 * ⚠️ El permiso de escritura NO se decide aquí: `datos.permisos.puede_editar` viene resuelto
 *    del servidor con el MISMO `editar` que exige la política. El cliente no lo recalcula.
 *
 * ⚠️ Duplicar y eliminar se RESUELVEN EN LA PANTALLA (`onDuplicar`, `onEliminar`): el modal y
 *    el diálogo de borrado viven allí, junto a los demás. Aquí sólo se avisa qué fila.
 */

/** Filas por página. La paginación es de cliente: el `DataTable` recibe la página cortada. */
const POR_PAGINA = 25

export function PanelRoles({
  datos,
  onDuplicar,
  onEliminar,
}: {
  datos: DatosPantallaRoles
  onDuplicar: (rol: RolLista) => void
  onEliminar: (rol: RolLista) => void
}) {
  const router = useRouter()
  const [filtros, setFiltros] = useState<FiltrosRol>(FILTROS_ROL_VACIOS)
  const [pagina, setPagina] = useState(1)
  const [rolEnPanel, setRolEnPanel] = useState<RolLista | null>(null)

  const filtrados = useMemo(() => filtrarRoles(datos.roles, filtros), [datos.roles, filtros])

  const visibles = useMemo(() => {
    const { desde, hasta } = rangoDePagina(pagina, POR_PAGINA, filtrados.length)
    return filtrados.slice(desde, hasta + 1)
  }, [filtrados, pagina])

  const activos = [filtros.busqueda, filtros.tipo].filter(Boolean).length

  const columnas = crearColumnasRoles({
    puedeEditar: datos.permisos.puede_editar,
    rolPropio: datos.identidad.rol_clave,
    // Las dos entradas abren la MISMA superficie: el panel decide solo si es editable.
    onAbrirPanel: (rol) => setRolEnPanel(rol),
    onEditar: (rol) => setRolEnPanel(rol),
    onDuplicar,
    onEliminar,
  })

  return (
    <>
      <FiltrosRoles
        filtros={filtros}
        activos={activos}
        onCambiar={(siguientes) => {
          setFiltros(siguientes)
          // Un filtro nuevo puede dejar menos páginas que la que se está mirando.
          setPagina(1)
        }}
      />

      <div className="px-3 py-3 sm:px-4">
        <DataTable<RolLista>
          columnas={columnas}
          filas={visibles}
          obtenerId={(rol) => rol.id}
          paginacion={{
            pagina,
            porPagina: POR_PAGINA,
            total: filtrados.length,
            onCambiar: setPagina,
          }}
          vacio={{
            titulo:
              activos > 0 ? "Ningún rol coincide con los filtros" : "Todavía no hay roles que mostrar",
            descripcion:
              activos > 0
                ? "Quita algún filtro para ver todos los roles de la empresa."
                : "Sólo están los roles sembrados por el alta. Crea uno propio para ajustar qué ve tu gente.",
          }}
        />
      </div>

      <PanelPermisos
        rol={rolEnPanel}
        abierto={rolEnPanel !== null}
        arbol={datos.arbol}
        acciones={datos.acciones}
        puedeEditar={datos.permisos.puede_editar}
        onCerrar={() => setRolEnPanel(null)}
        onGuardado={() => router.refresh()}
      />
    </>
  )
}
