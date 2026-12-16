"use client"

import { CheckCircle2, Eye, Pencil } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import {
  diasInclusivos,
  esTipoConGoce,
  etiquetaEstadoIncidencia,
  etiquetaTipoIncidencia,
  formatearRangoFechas,
  type EstadoIncidencia,
  type IncidenciaFila,
  type PermisosIncidencias,
} from "@/types/incidencias"
import type { AccionFila, ColumnaTabla } from "@/types/table"

function tonoEstado(estado: EstadoIncidencia): TonoPildora {
  if (estado === "aprobada") return "exito"
  if (estado === "rechazada") return "peligro"
  return "aviso"
}

/**
 * Columnas de la bandeja de incidencias.
 *
 * ⚠️ Las acciones las decide la PANTALLA: el kit no conoce que una incidencia
 *    resuelta es inmutable ni que el trabajador no entra a esta ruta.
 */
export function crearColumnasIncidencias({
  onVer,
  onEditar,
  onResolver,
  permisos,
}: {
  onVer: (fila: IncidenciaFila) => void
  onEditar?: (fila: IncidenciaFila) => void
  onResolver?: (fila: IncidenciaFila) => void
  permisos: PermisosIncidencias
}): ColumnaTabla<IncidenciaFila>[] {
  const acciones = (fila: IncidenciaFila): AccionFila[] => {
    const lista: AccionFila[] = [
      { id: "ver", etiqueta: "Ver incidencia", icono: Eye, onEjecutar: () => onVer(fila) },
    ]
    if (fila.estado === "registrada" && permisos.editar && onEditar) {
      lista.push({ id: "editar", etiqueta: "Editar incidencia", icono: Pencil, onEjecutar: () => onEditar(fila) })
    }
    if (fila.estado === "registrada" && permisos.aprobar && onResolver) {
      lista.push({
        id: "resolver",
        etiqueta: "Aprobar o rechazar",
        icono: CheckCircle2,
        onEjecutar: () => onResolver(fila),
      })
    }
    return lista
  }

  return [
    {
      id: "empleado",
      accessorFn: (fila) => fila.empleado,
      header: "Empleado",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="truncate text-[12.5px] font-medium">{row.original.empleado}</div>
          <div className="truncate font-mono text-[11px] text-muted-foreground">
            {row.original.numero_empleado}
          </div>
        </div>
      ),
    },
    {
      id: "tipo",
      accessorFn: (fila) => fila.tipo,
      header: "Tipo",
      cell: ({ row }) => <span className="text-[12.5px]">{etiquetaTipoIncidencia(row.original.tipo)}</span>,
    },
    {
      id: "fechas",
      accessorFn: (fila) => fila.fecha_inicio,
      header: "Fechas",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-[12px]">{formatearRangoFechas(row.original.fecha_inicio, row.original.fecha_fin)}</span>
      ),
    },
    {
      id: "dias",
      accessorFn: (fila) => diasInclusivos(fila.fecha_inicio, fila.fecha_fin),
      header: "Días",
      cell: ({ row }) => (
        <span className="tabular-nums text-[12px]">{diasInclusivos(row.original.fecha_inicio, row.original.fecha_fin)}</span>
      ),
    },
    {
      id: "motivo",
      accessorFn: (fila) => fila.motivo,
      header: "Motivo",
      cell: ({ row }) => (
        <span className="block max-w-[260px] truncate text-[12px]" title={row.original.motivo}>
          {row.original.motivo}
        </span>
      ),
    },
    {
      id: "con_goce",
      accessorFn: (fila) => (fila.con_goce ? "si" : "no"),
      header: "Con goce",
      cell: ({ row }) =>
        esTipoConGoce(row.original.tipo) ? (
          <span className="text-[12px]">{row.original.con_goce ? "Sí" : "No"}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={tonoEstado(row.original.estado)}>{etiquetaEstadoIncidencia(row.original.estado)}</Pildora>
      ),
    },
    {
      id: "resuelta_por",
      accessorFn: (fila) => fila.resuelta_por ?? "",
      header: "Resuelta por",
      cell: ({ row }) => (
        <span className="block max-w-[150px] truncate text-[11.5px] text-muted-foreground">
          {row.original.resuelta_por ?? "—"}
        </span>
      ),
    },
    crearColumnaAcciones<IncidenciaFila>({ obtenerAcciones: acciones }),
  ]
}
