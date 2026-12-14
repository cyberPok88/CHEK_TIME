"use client"

import { Archive, ArchiveRestore, Eye, Pencil, Power, UserMinus } from "lucide-react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { crearColumnaAcciones } from "@/components/data-table/columnas/crear-columna-acciones"
import {
  ETIQUETA_ESTADO,
  ETIQUETA_TIPO_JORNADA,
  etiquetaDias,
  etiquetaJornada,
  fechaCorta,
  type EmpleadoLista,
  type EstadoEmpleado,
  type EstadoLaboral,
} from "@/types/empleados"
import type { AccionFila, ColumnaTabla } from "@/types/table"

/**
 * Columnas del padrón, con el **ciclo de vida** en la fila.
 *
 * ⭐ La columna que justifica la pantalla es **Contrato**: quien no tiene jornada declarada no
 *    se puede calcular, y ese hueco se ve en la fila, no dentro de la ficha.
 *
 * 🔴 LA BAJA NO SE OFRECE CUANDO YA ESTÁ DADA (es terminal: la base responde `23514`) y **no
 *    se esconde** cuando aplica: es una acción con confirmación, no un icono que desaparece
 *    sin explicación. «Archivar» es otra cosa y por eso vive en su propio botón.
 *
 * ⚠️ Cuatro estados, cuatro tonos DISTINTOS: `baja` (terminal) y `archivado` (corrección de
 *    captura) no pueden verse igual — significan cosas opuestas.
 */
const TONO: Record<EstadoEmpleado, TonoPildora> = {
  activo: "exito",
  suspendido: "aviso",
  baja: "peligro",
  archivado: "neutro",
}

export function crearColumnasEmpleados({
  onVerFicha,
  onEditar,
  onCambiarEstado,
  onArchivar,
  puedeEditar,
}: {
  onVerFicha: (empleado: EmpleadoLista) => void
  onEditar: (empleado: EmpleadoLista) => void
  onCambiarEstado: (empleado: EmpleadoLista, estado: EstadoLaboral) => void
  onArchivar: (empleado: EmpleadoLista) => void
  puedeEditar: boolean
}): ColumnaTabla<EmpleadoLista>[] {
  return [
    {
      id: "numero",
      accessorFn: (fila) => fila.numero_empleado,
      header: "Número",
      cell: ({ row }) => (
        <span className="font-mono text-[13px] font-semibold tabular-nums">
          {row.original.numero_empleado}
        </span>
      ),
    },
    {
      id: "persona",
      accessorFn: (fila) => fila.nombre_completo,
      header: "Persona",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{row.original.nombre_completo}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {row.original.curp ? "CURP registrada" : "Sin CURP"}
            {row.original.tiene_cuenta ? " · cuenta ligada" : ""}
          </div>
        </div>
      ),
    },
    {
      id: "centro",
      accessorFn: (fila) => fila.centro_nombre,
      header: "Centro / Área",
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="truncate">{row.original.centro_nombre}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {row.original.area_nombre ?? "Sin área"}
          </div>
        </div>
      ),
    },
    {
      id: "ingreso",
      accessorFn: (fila) => fila.fecha_ingreso,
      header: "Ingreso",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          {fechaCorta(row.original.fecha_ingreso)}
        </span>
      ),
    },
    {
      id: "contrato",
      accessorFn: (fila) => fila.jornada_vigente_min ?? -1,
      header: "Contrato vigente",
      cell: ({ row }) => {
        const contrato = row.original.contrato_vigente
        if (!contrato) {
          return <Pildora tono="aviso">Sin contrato</Pildora>
        }

        return (
          <div className="min-w-0">
            <span className="font-mono text-[13px] font-semibold tabular-nums">
              {etiquetaJornada(contrato.jornada_declarada_min)}
            </span>
            <div className="truncate text-[11px] text-muted-foreground">
              {ETIQUETA_TIPO_JORNADA[contrato.tipo_jornada]} ·{" "}
              {etiquetaDias(contrato.dias_laborables)}
            </div>
          </div>
        )
      },
    },
    {
      id: "estado",
      accessorFn: (fila) => fila.estado,
      header: "Estado",
      cell: ({ row }) => (
        <Pildora tono={TONO[row.original.estado]}>{ETIQUETA_ESTADO[row.original.estado]}</Pildora>
      ),
    },
    crearColumnaAcciones<EmpleadoLista>({
      obtenerAcciones: (empleado) => {
        const sinPermiso = puedeEditar ? undefined : "Tu rol no edita el padrón"
        const acciones: AccionFila[] = [
          {
            id: "ficha",
            etiqueta: "Abrir ficha",
            icono: Eye,
            onEjecutar: () => onVerFicha(empleado),
          },
          {
            id: "editar",
            etiqueta: "Editar datos",
            icono: Pencil,
            deshabilitada: !puedeEditar,
            // El motivo va en el `title`: un botón apagado sin razón se lee como roto.
            motivo: sinPermiso,
            onEjecutar: () => onEditar(empleado),
          },
        ]

        // Suspender/reactivar y dar de baja sólo aplican a una relación viva. Una baja no se
        // repite (es terminal) y una ficha archivada se restaura, no se suspende.
        if (!empleado.es_archivado && empleado.estado !== "baja") {
          const suspendido = empleado.estado === "suspendido"

          acciones.push({
            id: suspendido ? "reactivar" : "suspender",
            etiqueta: suspendido ? "Reactivar" : "Suspender",
            icono: Power,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            onEjecutar: () => onCambiarEstado(empleado, suspendido ? "activo" : "suspendido"),
          })

          acciones.push({
            id: "baja",
            etiqueta: "Dar de baja",
            icono: UserMinus,
            deshabilitada: !puedeEditar,
            motivo: sinPermiso,
            peligrosa: true,
            onEjecutar: () => onCambiarEstado(empleado, "baja"),
          })
        }

        acciones.push(
          empleado.es_archivado
            ? {
                id: "desarchivar",
                etiqueta: "Restaurar ficha",
                icono: ArchiveRestore,
                deshabilitada: !puedeEditar,
                motivo: sinPermiso,
                onEjecutar: () => onArchivar(empleado),
              }
            : {
                id: "archivar",
                etiqueta: "Archivar ficha",
                icono: Archive,
                deshabilitada: !puedeEditar,
                // Archivar saca la ficha del reloj: sus checadas quedan huérfanas. No es una
                // baja y por eso el motivo lo dice.
                motivo: sinPermiso ?? "La saca de las listas y del reloj; la baja es otra cosa",
                peligrosa: true,
                onEjecutar: () => onArchivar(empleado),
              },
        )

        return acciones
      },
    }),
  ]
}
