"use client"

import { FiltroBusqueda } from "@/components/data-table/filtros/filtro-busqueda"
import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { FiltrosBar } from "@/components/data-table/filtros-bar"
import type { CentroOpcion, FiltrosUsuario, RolOpcion } from "@/types/usuarios"

/**
 * Filtros de la lista de cuentas. Dumb: recibe todo por props.
 *
 * Los catálogos ya vinieron en la lectura compuesta: un filtro que consulta es un
 * filtro que puede fallar.
 */
export function FiltrosUsuarios({
  filtros,
  onCambiar,
  roles,
  centros,
  activos,
}: {
  filtros: FiltrosUsuario
  onCambiar: (filtros: FiltrosUsuario) => void
  roles: RolOpcion[]
  centros: CentroOpcion[]
  activos: number
}) {
  return (
    <FiltrosBar
      activos={activos}
      onLimpiar={() => onCambiar({ busqueda: "", rol: "", estado: "", centro: "" })}
    >
      <FiltroBusqueda
        valor={filtros.busqueda}
        onCambiar={(busqueda) => onCambiar({ ...filtros, busqueda })}
        placeholder="Nombre o correo…"
      />

      <FiltroSelect
        etiqueta="Rol"
        valor={filtros.rol}
        onCambiar={(rol) => onCambiar({ ...filtros, rol })}
        opciones={roles.map((rol) => ({ valor: rol.id, etiqueta: rol.nombre }))}
      />

      <FiltroSelect
        etiqueta="Estado"
        valor={filtros.estado}
        onCambiar={(estado) => onCambiar({ ...filtros, estado })}
        opciones={[
          { valor: "activo", etiqueta: "Activo" },
          { valor: "inactivo", etiqueta: "Inactivo" },
          { valor: "archivado", etiqueta: "Archivado" },
        ]}
      />

      <FiltroSelect
        etiqueta="Centro"
        valor={filtros.centro}
        onCambiar={(centro) => onCambiar({ ...filtros, centro })}
        opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
      />
    </FiltrosBar>
  )
}
