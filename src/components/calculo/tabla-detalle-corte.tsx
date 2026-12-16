"use client"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { DataTable } from "@/components/data-table/data-table"
import { etiquetaEstadoDia, type CorteDetalleFila, type EstadoDia } from "@/types/calculo"
import type { ColumnaTabla } from "@/types/table"

function tonoEstado(estado: EstadoDia): TonoPildora {
  if (estado === "LABORADO") return "exito"
  if (estado === "FALTA") return "peligro"
  if (estado === "FESTIVO") return "info"
  if (estado === "SIN_PROGRAMACION") return "neutro"
  return "aviso"
}

function columnas(): ColumnaTabla<CorteDetalleFila>[] {
  return [
    { id: "empleado", accessorFn: (f) => f.empleado, header: "Empleado", cell: ({ row }) => <span className="font-medium">{row.original.empleado}</span> },
    { id: "fecha", accessorFn: (f) => f.fecha, header: "Fecha", cell: ({ row }) => <span className="font-mono text-[11.5px]">{row.original.fecha}</span> },
    { id: "estado", accessorFn: (f) => f.estado_dia, header: "Estado", cell: ({ row }) => <Pildora tono={tonoEstado(row.original.estado_dia)}>{etiquetaEstadoDia(row.original.estado_dia)}</Pildora> },
    { id: "jornada", accessorFn: (f) => f.jornada_declarada_min, header: "Jornada", cell: ({ row }) => <span className="tabular-nums">{row.original.jornada_declarada_min}</span> },
    { id: "ordinarios", accessorFn: (f) => f.minutos_ordinarios, header: "Ordinarios", cell: ({ row }) => <span className="tabular-nums">{row.original.minutos_ordinarios}</span> },
    { id: "extra", accessorFn: (f) => f.minutos_extra, header: "Extra", cell: ({ row }) => <span className="tabular-nums">{row.original.minutos_extra}</span> },
    { id: "retardo", accessorFn: (f) => f.minutos_retardo, header: "Retardo", cell: ({ row }) => <span className="tabular-nums">{row.original.minutos_retardo}</span> },
  ]
}

export function TablaDetalleCorte({ filas }: { filas: CorteDetalleFila[] }) {
  return (
    <DataTable
      columnas={columnas()}
      filas={filas}
      obtenerId={(fila) => fila.id}
      vacio={{ titulo: "Sin detalle en este corte", descripcion: "El preview o el cierre todavía no generan filas." }}
    />
  )
}
