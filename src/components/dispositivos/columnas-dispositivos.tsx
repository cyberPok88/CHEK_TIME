import { Archive, Eye, KeyRound, Pencil, Power } from "lucide-react"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { fechaHora } from "@/types/marcajes"
import {
  ETIQUETA_ESTADO_DISPOSITIVO,
  TONO_ESTADO_DISPOSITIVO,
  type DispositivoLista,
} from "@/types/dispositivos"
import type { AccionFila, ColumnaTabla } from "@/types/table"

/**
 * COLUMNAS DE DISPOSITIVOS (Guía 1.7) — versión final (D1-A).
 *
 * Cinco iconos inline: Ver, Editar, Rotar token, Activar/Desactivar y
 * Archivar. Sin menú ⋮. Un archivado solo ofrece Ver.
 */
export function crearColumnasDispositivos({
  onVer,
  onEditar,
  onRotar,
  onCambiarActivo,
  onArchivar,
  puedeEditar,
}: {
  onVer: (fila: DispositivoLista) => void
  onEditar: (fila: DispositivoLista) => void
  onRotar: (fila: DispositivoLista) => void
  onCambiarActivo: (fila: DispositivoLista) => void
  onArchivar: (fila: DispositivoLista) => void
  puedeEditar: boolean
}): ColumnaTabla<DispositivoLista>[] {
  return [
    {
      id: "nombre",
      accessorFn: (fila) => fila.nombre,
      header: "Dispositivo",
      cell: ({ row }) => <span className="font-medium">{row.original.nombre}</span>,
    },
    {
      id: "centro",
      accessorFn: (fila) => fila.centro_nombre,
      header: "Centro de trabajo",
      cell: ({ row }) => <span>{row.original.centro_nombre}</span>,
    },
    {
      id: "identificador",
      accessorFn: (fila) => fila.identificador,
      header: "NS",
      cell: ({ row }) => (
        <span className="font-mono text-[13px] font-semibold tabular-nums">{row.original.identificador}</span>
      ),
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={TONO_ESTADO_DISPOSITIVO[row.original.estado]}>
          {ETIQUETA_ESTADO_DISPOSITIVO[row.original.estado]}
        </Pildora>
      ),
    },
    {
      id: "ultima",
      accessorFn: (fila) => fila.ultima_sincronizacion ?? "",
      header: "Última checada",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">{fechaHora(row.original.ultima_sincronizacion)}</span>
      ),
    },
    crearColumnaAcciones<DispositivoLista>({
      obtenerAcciones: (fila) => {
        const sinPermiso = puedeEditar ? undefined : "Tu rol no puede editar Dispositivos."
        const acciones: AccionFila[] = [
          {
            id: "ver",
            etiqueta: "Ver detalle",
            icono: Eye,
            onEjecutar: () => onVer(fila),
          },
        ]

        if (!fila.es_archivado) {
          acciones.push({
            id: "editar",
            etiqueta: "Editar",
            icono: Pencil,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            onEjecutar: () => onEditar(fila),
          })

          acciones.push({
            id: "rotar",
            etiqueta: "Rotar token",
            icono: KeyRound,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            onEjecutar: () => onRotar(fila),
          })

          acciones.push({
            id: fila.es_activo ? "desactivar" : "activar",
            etiqueta: fila.es_activo ? "Desactivar" : "Activar",
            icono: Power,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            onEjecutar: () => onCambiarActivo(fila),
          })

          acciones.push({
            id: "archivar",
            etiqueta: "Archivar",
            icono: Archive,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            peligrosa: true,
            onEjecutar: () => onArchivar(fila),
          })
        }

        return acciones
      },
    }),
  ]
}
