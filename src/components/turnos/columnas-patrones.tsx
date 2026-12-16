"use client"

import { Archive, Eye, Pencil } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import {
  etiquetaCiclo,
  type PatronTurnoLista,
  type PermisosTurnos,
} from "@/types/turnos"
import type { AccionFila, ColumnaTabla } from "@/types/table"

/**
 * Columnas de los patrones de turno.
 *
 * ⚠️ La acción de fila depende de los permisos y del estado: un patrón archivado no se
 *    edita ni se archiva otra vez; «Ver» sigue disponible. Si la pantalla no pasa
 *    manejadores (P2, antes de P3), la columna de acciones queda vacía.
 */
const FORMATO_FECHA_HORA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
})

function formatoAncla(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return "—"
  return FORMATO_FECHA_HORA.format(fecha)
}

function estadoDe(fila: PatronTurnoLista): { etiqueta: string; tono: TonoPildora } {
  if (fila.es_archivado) return { etiqueta: "Archivado", tono: "aviso" }
  if (fila.es_activo) return { etiqueta: "Activo", tono: "exito" }
  return { etiqueta: "Inactivo", tono: "neutro" }
}

export function crearColumnasPatrones({
  permisos,
  onVer,
  onEditar,
  onArchivar,
}: {
  permisos: PermisosTurnos
  onVer?: (fila: PatronTurnoLista) => void
  onEditar?: (fila: PatronTurnoLista) => void
  onArchivar?: (fila: PatronTurnoLista) => void
}): ColumnaTabla<PatronTurnoLista>[] {
  return [
    {
      id: "clave",
      accessorFn: (fila) => fila.clave,
      header: "Clave",
      cell: ({ row }) => (
        <span className="font-mono text-[12px] font-semibold tabular-nums">{row.original.clave}</span>
      ),
    },
    {
      id: "nombre",
      accessorFn: (fila) => fila.nombre,
      header: "Nombre",
      cell: ({ row }) => <span className="font-medium">{row.original.nombre}</span>,
    },
    {
      id: "ciclo",
      accessorFn: (fila) => fila.ciclo_minutos,
      header: "Ciclo",
      cell: ({ row }) => <Pildora tono="neutro">{etiquetaCiclo(row.original.ciclo_minutos)}</Pildora>,
    },
    {
      id: "ancla",
      accessorFn: (fila) => fila.ancla,
      header: "Ancla",
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[12px] tabular-nums text-muted-foreground">
          {formatoAncla(row.original.ancla)}
        </span>
      ),
    },
    {
      id: "segmentos",
      accessorFn: (fila) => fila.segmentos_count,
      header: "Segmentos",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">
          {row.original.segmentos_count}
          <span className="text-xs text-muted-foreground">
            {" "}
            segmento{row.original.segmentos_count === 1 ? "" : "s"}
          </span>
        </span>
      ),
    },
    {
      id: "estado",
      accessorFn: (fila) => (fila.es_archivado ? 2 : fila.es_activo ? 0 : 1),
      header: "Estado",
      cell: ({ row }) => {
        const estado = estadoDe(row.original)
        return <Pildora tono={estado.tono}>{estado.etiqueta}</Pildora>
      },
    },
    crearColumnaAcciones<PatronTurnoLista>({
      obtenerAcciones: (fila) => {
        const acciones: AccionFila[] = []

        if (onVer) {
          acciones.push({
            id: "ver",
            etiqueta: "Ver turno",
            icono: Eye,
            onEjecutar: () => onVer(fila),
          })
        }

        if (onEditar && permisos.editar && !fila.es_archivado) {
          acciones.push({
            id: "editar",
            etiqueta: "Editar turno",
            icono: Pencil,
            onEjecutar: () => onEditar(fila),
          })
        }

        if (onArchivar && permisos.borrar && !fila.es_archivado) {
          acciones.push({
            id: "archivar",
            etiqueta: "Archivar turno",
            icono: Archive,
            peligrosa: true,
            onEjecutar: () => onArchivar(fila),
          })
        }

        return acciones
      },
    }),
  ]
}
