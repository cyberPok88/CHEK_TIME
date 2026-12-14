"use client"

import { Copy, Eye, Pencil, SlidersHorizontal, Trash2 } from "lucide-react"
import { Pildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { TEXTO_TIPO, TONO_TIPO, esRolBlindado, type RolLista, type TipoRol } from "@/types/roles"
import { ETIQUETA_ALCANCE } from "@/types/usuarios"
import type { ColumnaTabla } from "@/types/table"

/**
 * Columnas de la lista de roles.
 *
 * ⚠️ Las acciones dependen de la FILA y del PERMISO, en ese orden: un rol blindado no se
 *    edita ni se elimina, pero SÍ se duplica (D11). Y si el rol de quien mira no tiene
 *    `editar`, las tres acciones de escritura se apagan con su motivo.
 *
 * ⚠️ La columna de acciones es la del KIT, con iconos y el motivo en el `title`: es la
 *    misma gramática que las otras dos tablas de la pantalla. La 0.10 la había re-declarado
 *    con botones de texto porque el kit no tenía dónde poner el motivo; desde el Anexo B el
 *    contrato `AccionFila` lo tiene y la excepción desapareció.
 *
 * ⚠️ El orden es el del mockup aprobado: `Permisos | Editar Duplicar Eliminar`, con la
 *    primera separada por el criterio de lectura (leer primero, escribir después).
 */

export function crearColumnasRoles({
  puedeEditar,
  rolPropio,
  onAbrirPanel,
  onEditar,
  onDuplicar,
  onEliminar,
}: {
  puedeEditar: boolean
  /** La clave del rol de quien mira: su fila se marca «tu rol». */
  rolPropio: string
  onAbrirPanel: (rol: RolLista) => void
  onEditar: (rol: RolLista) => void
  onDuplicar: (rol: RolLista) => void
  onEliminar: (rol: RolLista) => void
}): ColumnaTabla<RolLista>[] {
  return [
    {
      id: "rol",
      accessorFn: (fila) => fila.nombre,
      header: "Rol",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium" title={row.original.descripcion ?? undefined}>
            {row.original.nombre}
          </span>
          {row.original.clave === rolPropio && <Pildora tono="info">tu rol</Pildora>}
        </div>
      ),
    },
    {
      id: "clave",
      accessorFn: (fila) => fila.clave,
      header: "Clave",
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-muted-foreground">{row.original.clave}</span>
      ),
    },
    {
      id: "alcance",
      accessorFn: (fila) => fila.alcance_datos,
      header: "Alcance",
      cell: ({ row }) => ETIQUETA_ALCANCE[row.original.alcance_datos],
    },
    {
      id: "tipo",
      accessorFn: (fila) => (esRolBlindado(fila) ? "blindado" : "propio"),
      header: "Tipo",
      cell: ({ row }) => {
        const tipo: TipoRol = esRolBlindado(row.original) ? "blindado" : "propio"
        return <Pildora tono={TONO_TIPO[tipo]}>{TEXTO_TIPO[tipo]}</Pildora>
      },
    },
    {
      id: "cuentas",
      accessorFn: (fila) => fila.cuentas,
      header: () => <span className="block text-center">Cuentas</span>,
      cell: ({ row }) => {
        const cuentas = row.original.cuentas
        const texto = cuentas === 1 ? "1 cuenta usa" : `${cuentas} cuentas usan`

        return (
          <div className="text-center font-medium tabular-nums" title={`${texto} este rol`}>
            {cuentas}
          </div>
        )
      },
    },
    crearColumnaAcciones<RolLista>({
      obtenerAcciones: (rol) => {
        const blindado = esRolBlindado(rol)
        const sinPermiso = puedeEditar ? undefined : "Tu rol no tiene el permiso de edición en esta pantalla"

        return [
          {
            id: "permisos",
            etiqueta: blindado ? "Ver permisos" : "Permisos",
            icono: blindado ? Eye : SlidersHorizontal,
            onEjecutar: () => onAbrirPanel(rol),
          },
          {
            id: "editar",
            etiqueta: "Editar",
            icono: Pencil,
            deshabilitada: blindado || !puedeEditar,
            motivo: blindado ? "Los roles blindados no se editan" : sinPermiso,
            onEjecutar: () => onEditar(rol),
          },
          {
            id: "duplicar",
            etiqueta: "Duplicar",
            icono: Copy,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            onEjecutar: () => onDuplicar(rol),
          },
          {
            id: "eliminar",
            etiqueta: "Eliminar",
            icono: Trash2,
            deshabilitada: blindado || !puedeEditar,
            peligrosa: true,
            motivo: blindado
              ? "Los roles blindados no se eliminan"
              : (sinPermiso ??
                (rol.cuentas > 0
                  ? `Pide reasignar sus ${rol.cuentas} ${rol.cuentas === 1 ? "cuenta" : "cuentas"} antes de eliminar`
                  : undefined)),
            onEjecutar: () => onEliminar(rol),
          },
        ]
      },
    }),
  ]
}
