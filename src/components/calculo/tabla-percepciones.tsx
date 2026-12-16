"use client"

import { DataTable } from "@/components/data-table/data-table"
import { etiquetaConcepto, importePesos, type PercepcionFila } from "@/types/calculo"
import type { ColumnaTabla } from "@/types/table"

function columnas(): ColumnaTabla<PercepcionFila>[] {
  return [
    { id: "empleado", accessorFn: (f) => f.empleado, header: "Empleado", cell: ({ row }) => <span className="font-medium">{row.original.empleado}</span> },
    { id: "concepto", accessorFn: (f) => f.concepto, header: "Concepto", cell: ({ row }) => <span>{etiquetaConcepto(row.original.concepto)}</span> },
    { id: "minutos", accessorFn: (f) => f.minutos_base, header: "Minutos base", cell: ({ row }) => <span className="tabular-nums">{row.original.minutos_base}</span> },
    { id: "factor", accessorFn: (f) => f.factor, header: "Factor", cell: ({ row }) => <span className="tabular-nums">{row.original.factor}</span> },
    { id: "importe", accessorFn: (f) => f.importe_centavos, header: "Importe", cell: ({ row }) => <span className="tabular-nums">{importePesos(row.original.importe_centavos)}</span> },
  ]
}

export function TablaPercepciones({ filas }: { filas: PercepcionFila[] }) {
  return (
    <DataTable
      columnas={columnas()}
      filas={filas}
      obtenerId={(fila) => fila.id}
      vacio={{ titulo: "Sin percepciones", descripcion: "El corte no tiene percepciones para mostrar." }}
    />
  )
}
