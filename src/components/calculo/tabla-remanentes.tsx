"use client"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { DataTable } from "@/components/data-table/data-table"
import type { RemanenteFila } from "@/types/calculo"
import type { ColumnaTabla } from "@/types/table"

function columnas(): ColumnaTabla<RemanenteFila>[] {
  return [
    { id: "empleado", accessorFn: (f) => f.empleado, header: "Empleado", cell: ({ row }) => <span className="font-medium">{row.original.empleado}</span> },
    { id: "minutos", accessorFn: (f) => f.minutos, header: "Minutos", cell: ({ row }) => <span className="tabular-nums">{row.original.minutos}</span> },
    { id: "motivo", accessorFn: (f) => f.motivo, header: "Motivo", cell: ({ row }) => <span className="text-[12px]">{row.original.motivo}</span> },
    { id: "origen", accessorFn: (f) => f.id_corte_origen, header: "Origen", cell: ({ row }) => <span className="font-mono text-[11px]">{row.original.id_corte_origen}</span> },
    { id: "aplicado", accessorFn: (f) => f.aplicado_en, header: "Aplicado", cell: ({ row }) => row.original.aplicado_en ? <Pildora tono="exito">Aplicado</Pildora> : <Pildora tono="aviso">Pendiente</Pildora> },
  ]
}

export function TablaRemanentes({ filas }: { filas: RemanenteFila[] }) {
  return (
    <DataTable
      columnas={columnas()}
      filas={filas}
      obtenerId={(fila) => fila.id}
      vacio={{ titulo: "Sin remanentes", descripcion: "Los remanentes nacen al anular un corte cerrado." }}
    />
  )
}
