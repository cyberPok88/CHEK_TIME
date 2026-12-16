"use client"

import { Eye, Play, XCircle } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import { ETIQUETA_ESTADO_CORTE, type CorteLista, type EstadoCorte } from "@/types/calculo"
import type { AccionFila, ColumnaTabla } from "@/types/table"

function varianteEstado(estado: EstadoCorte): TonoPildora {
  if (estado === "cerrado") return "exito"
  if (estado === "abierto") return "aviso"
  if (estado === "anulado") return "peligro"
  return "neutro"
}

export function crearColumnasCortes({
  onVer,
  onCalcular,
  onAnular,
}: {
  onVer?: (fila: CorteLista) => void
  onCalcular?: (fila: CorteLista) => void
  onAnular?: (fila: CorteLista) => void
}): ColumnaTabla<CorteLista>[] {
  const acciones = (fila: CorteLista): AccionFila[] => {
    const lista: AccionFila[] = []
    if ((fila.estado === "cerrado" || fila.estado === "anulado") && onVer) {
      lista.push({ id: "ver", etiqueta: "Ver expediente", icono: Eye, onEjecutar: () => onVer(fila) })
    }
    if (fila.estado === "abierto" && onCalcular) {
      lista.push({ id: "calcular", etiqueta: "Calcular", icono: Play, onEjecutar: () => onCalcular(fila) })
    }
    if (fila.estado === "cerrado" && onAnular) {
      lista.push({ id: "anular", etiqueta: "Anular", icono: XCircle, onEjecutar: () => onAnular(fila), peligrosa: true })
    }
    return lista
  }

  return [
    {
      id: "periodo",
      accessorFn: (fila) => fila.periodo_inicio,
      header: "Periodo",
      cell: ({ row }) => (
        <span className="text-[12.5px] font-medium">{row.original.periodo_inicio} → {row.original.periodo_fin}</span>
      ),
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => <Pildora tono={varianteEstado(row.original.estado)}>{ETIQUETA_ESTADO_CORTE[row.original.estado]}</Pildora>,
    },
    {
      id: "folio",
      accessorFn: (fila) => fila.folio,
      header: "Folio",
      cell: ({ row }) => <span className="font-mono text-[11.5px]">{row.original.folio ?? "—"}</span>,
    },
    {
      id: "huella",
      accessorFn: (fila) => fila.huella,
      header: "Huella",
      cell: ({ row }) => <span className="font-mono text-[11px] text-muted-foreground">{row.original.huella ? `${row.original.huella.slice(0, 8)}…` : "—"}</span>,
    },
    {
      id: "cerrado_en",
      accessorFn: (fila) => fila.cerrado_en,
      header: "Cerrado",
      cell: ({ row }) => <span className="text-[12px] text-muted-foreground">{row.original.cerrado_en ? new Date(row.original.cerrado_en).toLocaleDateString("es-MX") : "—"}</span>,
    },
    crearColumnaAcciones<CorteLista>({ obtenerAcciones: acciones }),
  ]
}
