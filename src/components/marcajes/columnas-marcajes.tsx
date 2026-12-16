"use client"

import { Eye } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { ETIQUETA_TIPO, fechaHora, type MarcajeFila, type TipoMarcaje } from "@/types/marcajes"
import type { ColumnaTabla } from "@/types/table"

/**
 * Columnas del historial.
 *
 * ⭐ Cuatro tonos distintos para los cuatro tipos: salida a comer y regreso no son
 *    «entrada»; si se pintan igual, la secuencia de la jornada se lee mal de un vistazo.
 *
 * ⚠️ El aviso de vigencia (`excede_vigencia`) es DERIVADO de `empleados.estado = 'baja'`
 *    (M15): no existe columna en `marcajes`. Por eso la celda lo recalcula del join.
 */
const TONO: Record<TipoMarcaje, TonoPildora> = {
  ENTRADA: "exito",
  SALIDA_COMER: "info",
  REGRESO_COMER: "info",
  SALIDA: "neutro",
}

export function crearColumnasMarcajes({
  onVerDetalle,
}: {
  onVerDetalle: (fila: MarcajeFila) => void
}): ColumnaTabla<MarcajeFila>[] {
  return [
    {
      id: "fecha",
      accessorFn: (fila) => fila.ocurrido_en,
      header: "Fecha y hora",
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[12px] tabular-nums text-muted-foreground">
          {fechaHora(row.original.ocurrido_en)}
        </span>
      ),
    },
    {
      id: "empleado",
      accessorFn: (fila) => fila.empleado,
      header: "Empleado",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{row.original.empleado}</div>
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
      cell: ({ row }) => (
        <Pildora tono={TONO[row.original.tipo]}>{ETIQUETA_TIPO[row.original.tipo]}</Pildora>
      ),
    },
    {
      id: "centro",
      accessorFn: (fila) => fila.centro_nombre,
      header: "Sucursal",
      cell: ({ row }) => <span className="truncate">{row.original.centro_nombre}</span>,
    },
    {
      id: "canal",
      accessorFn: (fila) => fila.canal_nombre,
      header: "Canal",
      cell: ({ row }) => <span className="truncate">{row.original.canal_nombre}</span>,
    },
    {
      id: "aviso",
      accessorFn: (fila) => (fila.excede_vigencia ? 1 : 0),
      header: "Aviso",
      cell: ({ row }) =>
        row.original.excede_vigencia ? (
          <Pildora tono="aviso" title="La persona está dada de baja en el padrón; la checada queda como evidencia">
            Excede vigencia
          </Pildora>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    crearColumnaAcciones<MarcajeFila>({
      obtenerAcciones: (fila) => [
        {
          id: "detalle",
          etiqueta: "Ver detalle",
          icono: Eye,
          onEjecutar: () => onVerDetalle(fila),
        },
      ],
    }),
  ]
}
