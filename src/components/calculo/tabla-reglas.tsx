"use client"

import { Eye, History, Power } from "lucide-react"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { DataTable } from "@/components/data-table/data-table"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import type { ReglaCalculo } from "@/types/calculo"
import type { AccionFila, ColumnaTabla } from "@/types/table"

const DESCUENTO: Record<string, string> = {
  inicio_programado: "Desde inicio programado",
  umbral: "Desde umbral",
}

const FESTIVO: Record<string, string> = {
  no_laborable: "No laborable",
  laborable: "Laborable",
  descanso_obligatorio: "Descanso obligatorio",
}

export function TablaReglas({
  filas,
  onVer,
  onVersionar,
  onCambiarEstado,
}: {
  filas: ReglaCalculo[]
  onVer?: (regla: ReglaCalculo) => void
  onVersionar?: (regla: ReglaCalculo) => void
  onCambiarEstado?: (regla: ReglaCalculo) => void
}) {
  const columnas: ColumnaTabla<ReglaCalculo>[] = [
    {
      id: "centro",
      accessorFn: (fila) => fila.centro_nombre ?? "Empresa",
      header: "Ámbito",
      cell: ({ row }) => <span className="font-medium">{row.original.centro_nombre ?? "Empresa"}</span>,
    },
    {
      id: "version",
      accessorFn: (fila) => fila.version,
      header: "Versión",
      cell: ({ row }) => <span className="tabular-nums">v{row.original.version}</span>,
    },
    {
      id: "vigencia",
      accessorFn: (fila) => fila.vigente_desde,
      header: "Vigencia",
      cell: ({ row }) => (
        <span className="font-mono text-[11.5px]">
          {row.original.vigente_desde} → {row.original.vigente_hasta ?? "abierta"}
        </span>
      ),
    },
    {
      id: "descuento",
      accessorFn: (fila) => fila.descuento_desde,
      header: "Descuento",
      cell: ({ row }) => <span className="text-[12px]">{DESCUENTO[row.original.descuento_desde] ?? row.original.descuento_desde}</span>,
    },
    {
      id: "tnt",
      accessorFn: (fila) => fila.tnt_habilitado,
      header: "TNT",
      cell: ({ row }) => (
        <Pildora tono={row.original.tnt_habilitado ? "info" : "neutro"}>
          {row.original.tnt_habilitado
            ? `Sí · ${row.original.tnt_minutos_umbral ?? "—"} min · x${row.original.tnt_factor ?? "—"}`
            : "No"}
        </Pildora>
      ),
    },
    {
      id: "festivo",
      accessorFn: (fila) => fila.tratamiento_festivo,
      header: "Festivo",
      cell: ({ row }) => <span className="text-[12px]">{FESTIVO[row.original.tratamiento_festivo] ?? row.original.tratamiento_festivo}</span>,
    },
    {
      id: "activa",
      accessorFn: (fila) => fila.es_activa,
      header: "Estado",
      cell: ({ row }) => <Pildora tono={row.original.es_activa ? "exito" : "neutro"}>{row.original.es_activa ? "Activa" : "Inactiva"}</Pildora>,
    },
    crearColumnaAcciones<ReglaCalculo>({
      obtenerAcciones: (fila): AccionFila[] => {
        const acciones: AccionFila[] = []
        if (onVer) acciones.push({ id: "ver", etiqueta: "Ver regla", icono: Eye, onEjecutar: () => onVer(fila) })
        if (onVersionar) acciones.push({ id: "versionar", etiqueta: "Nueva versión", icono: History, onEjecutar: () => onVersionar(fila) })
        if (onCambiarEstado) {
          acciones.push({
            id: "estado",
            etiqueta: fila.es_activa ? "Desactivar regla" : "Activar regla",
            icono: Power,
            onEjecutar: () => onCambiarEstado(fila),
          })
        }
        return acciones
      },
    }),
  ]

  return (
    <DataTable
      columnas={columnas}
      filas={filas}
      obtenerId={(fila) => fila.id}
      vacio={{ titulo: "Sin reglas de cálculo", descripcion: "Crea la primera regla con «Nueva regla». El preview de un corte exige una regla vigente." }}
    />
  )
}
