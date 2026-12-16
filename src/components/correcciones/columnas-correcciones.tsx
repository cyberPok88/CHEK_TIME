"use client"

import { CheckCircle2, Eye } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import {
  etiquetaEstadoCorreccion,
  etiquetaTipoCorreccion,
  fechaHoraCorta,
  formatearFechaCorta,
  type CorreccionFila,
  type EstadoCorreccion,
  type PermisosCorrecciones,
} from "@/types/incidencias"
import type { AccionFila, ColumnaTabla } from "@/types/table"

function tonoEstado(estado: EstadoCorreccion): TonoPildora {
  if (estado === "aprobada") return "exito"
  if (estado === "rechazada") return "peligro"
  return "aviso"
}

/**
 * Columnas de la bandeja de correcciones.
 *
 * ⚠️ El trabajador ve solo sus filas por RLS; la pantalla no filtra por su
 *    cuenta ni confía en que el cliente lo haga. La acción «Resolver» se oculta
 *    sin `aprobar` y solo aplica a una solicitud.
 */
export function crearColumnasCorrecciones({
  onVer,
  onResolver,
  permisos,
}: {
  onVer: (fila: CorreccionFila) => void
  onResolver?: (fila: CorreccionFila) => void
  permisos: PermisosCorrecciones
}): ColumnaTabla<CorreccionFila>[] {
  const acciones = (fila: CorreccionFila): AccionFila[] => {
    const lista: AccionFila[] = [
      { id: "ver", etiqueta: "Ver corrección", icono: Eye, onEjecutar: () => onVer(fila) },
    ]
    if (fila.estado === "solicitada" && permisos.aprobar && onResolver) {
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
      cell: ({ row }) => <span className="text-[12.5px]">{etiquetaTipoCorreccion(row.original.tipo)}</span>,
    },
    {
      id: "fecha",
      accessorFn: (fila) => fila.fecha,
      header: "Fecha",
      cell: ({ row }) => <span className="whitespace-nowrap text-[12px]">{formatearFechaCorta(row.original.fecha)}</span>,
    },
    {
      id: "valor",
      accessorFn: (fila) => fila.valor_propuesto ?? "",
      header: "Valor propuesto",
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[11.5px] tabular-nums text-muted-foreground">
          {row.original.valor_propuesto ? fechaHoraCorta(row.original.valor_propuesto, row.original.zona_horaria) : "—"}
        </span>
      ),
    },
    {
      id: "motivo",
      accessorFn: (fila) => fila.motivo,
      header: "Motivo",
      cell: ({ row }) => (
        <span className="block max-w-[250px] truncate text-[12px]" title={row.original.motivo}>
          {row.original.motivo}
        </span>
      ),
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={tonoEstado(row.original.estado)}>{etiquetaEstadoCorreccion(row.original.estado)}</Pildora>
      ),
    },
    {
      id: "solicitante",
      accessorFn: (fila) => fila.solicitante,
      header: "Solicitó",
      cell: ({ row }) => (
        <span className="block max-w-[120px] truncate text-[11.5px] text-muted-foreground">{row.original.solicitante}</span>
      ),
    },
    {
      id: "resolutor",
      accessorFn: (fila) => fila.resolutor ?? "",
      header: "Resolvió",
      cell: ({ row }) => (
        <span className="block max-w-[120px] truncate text-[11.5px] text-muted-foreground">
          {row.original.resolutor ?? "—"}
        </span>
      ),
    },
    crearColumnaAcciones<CorreccionFila>({ obtenerAcciones: acciones }),
  ]
}
