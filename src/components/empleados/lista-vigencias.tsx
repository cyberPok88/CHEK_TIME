"use client"

import { Archive, ArchiveRestore, CalendarOff } from "lucide-react"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { formatearMoneda } from "@/lib/formato"
import {
  ETIQUETA_PERIODICIDAD,
  ETIQUETA_TIPO_JORNADA,
  cubre,
  etiquetaDias,
  etiquetaJornada,
  fechaCorta,
  hoyEnMexico,
  type ContratoEmpleado,
  type SalarioEmpleado,
  type TipoVigencia,
} from "@/types/empleados"
import { cn } from "@/lib/utils"

/**
 * LA LISTA DE VIGENCIAS — el histórico de una hija, en la pestaña de la ficha.
 *
 * ⭐ Es UN componente para las dos: contrato y salario comparten fila, rango, estado y
 *    acciones; sólo cambia la cifra que se muestra (horas vs importe).
 *
 * ⚠️ El histórico es de SÓLO LECTURA: una vigencia que ya corrió es evidencia de lo que se
 *    usó para calcular. Por eso la fila histórica no ofrece «editar», sólo «cerrar» (la
 *    vigente) y «archivar» (la capturada por error).
 */

export type AccionVigencia = "cerrar" | "archivar" | "restaurar"

export function ListaVigencias({
  tipo,
  vigente,
  historico,
  puedeEditar,
  onAccion,
}: {
  tipo: TipoVigencia
  /** La fila que cubre hoy, si existe. Se pinta primero y con su píldora. */
  vigente: ContratoEmpleado | SalarioEmpleado | null
  /** El resto, más reciente primero. */
  historico: (ContratoEmpleado | SalarioEmpleado)[]
  puedeEditar: boolean
  onAccion: (accion: AccionVigencia, fila: ContratoEmpleado | SalarioEmpleado) => void
}) {
  const hoy = hoyEnMexico()

  if (!vigente && historico.length === 0) {
    return (
      <div className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-surface px-4 py-6 text-center">
        <CalendarOff aria-hidden className="h-5 w-5 text-muted-foreground/60" />
        <p className="text-[13px] text-muted-foreground">
          {tipo === "contrato"
            ? "Sin contrato: su jornada no se puede calcular."
            : "Sin salario capturado."}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5">
      {vigente && (
        <div className="overflow-hidden rounded-md border border-border">
          <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-3 py-2">
            <Pildora tono="exito">Vigente</Pildora>
            <CifraDe tipo={tipo} fila={vigente} />
            <span className="ml-auto flex gap-1.5">
              <button
                type="button"
                onClick={() => onAccion("cerrar", vigente)}
                disabled={!puedeEditar}
                title={puedeEditar ? "Darle fecha de fin" : "Tu rol no edita el padrón"}
                className={cn(
                  "rounded-md border border-border bg-surface px-2.5 py-1 text-[12px] font-semibold",
                  puedeEditar ? "hover:bg-hover-background" : "cursor-not-allowed opacity-50",
                )}
              >
                Cerrar vigencia
              </button>
              <button
                type="button"
                onClick={() => onAccion("archivar", vigente)}
                disabled={!puedeEditar}
                title={
                  puedeEditar
                    ? "Archivar — libera el rango, no borra el dato"
                    : "Tu rol no edita el padrón"
                }
                aria-label="Archivar la vigencia"
                className={cn(
                  "rounded-md border border-border bg-surface p-1.5",
                  puedeEditar ? "hover:bg-hover-background" : "cursor-not-allowed opacity-50",
                )}
              >
                <Archive aria-hidden className="h-3.5 w-3.5" />
              </button>
            </span>
          </div>
          <DetalleDe tipo={tipo} fila={vigente} />
        </div>
      )}

      {historico.map((fila) => {
        const archivada = fila.es_archivado
        const enCurso = cubre(fila, hoy)

        return (
          <div
            key={fila.id}
            className={cn(
              "overflow-hidden rounded-md border border-border",
              archivada && "opacity-70",
            )}
          >
            <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-3 py-2">
              <Pildora tono={archivada ? "neutro" : enCurso ? "exito" : "neutro"}>
                {archivada ? "Archivada" : enCurso ? "Vigente" : "Cerrada"}
              </Pildora>
              <CifraDe tipo={tipo} fila={fila} />
              <span className="ml-auto">
                <button
                  type="button"
                  onClick={() => onAccion(archivada ? "restaurar" : "archivar", fila)}
                  disabled={!puedeEditar}
                  title={
                    puedeEditar
                      ? archivada
                        ? "Restaurar — vuelve a participar en el control de traslapes"
                        : "Archivar — libera el rango, no borra el dato"
                      : "Tu rol no edita el padrón"
                  }
                  aria-label={archivada ? "Restaurar la vigencia" : "Archivar la vigencia"}
                  className={cn(
                    "rounded-md border border-border bg-surface p-1.5",
                    puedeEditar ? "hover:bg-hover-background" : "cursor-not-allowed opacity-50",
                  )}
                >
                  {archivada ? (
                    <ArchiveRestore aria-hidden className="h-3.5 w-3.5" />
                  ) : (
                    <Archive aria-hidden className="h-3.5 w-3.5" />
                  )}
                </button>
              </span>
            </div>
            <DetalleDe tipo={tipo} fila={fila} />
          </div>
        )
      })}
    </div>
  )
}

/** La racha de fechas: es lo que distingue una vigencia de otra. */
function DetalleDe({
  tipo,
  fila,
}: {
  tipo: TipoVigencia
  fila: ContratoEmpleado | SalarioEmpleado
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[12.5px]">
      <span className="font-mono tabular-nums text-muted-foreground">
        {fechaCorta(fila.vigente_desde)} → {fila.vigente_hasta ? fechaCorta(fila.vigente_hasta) : "hoy"}
      </span>

      {tipo === "contrato" && "tipo_jornada" in fila && (
        <span className="text-muted-foreground">
          {ETIQUETA_TIPO_JORNADA[fila.tipo_jornada]} · {etiquetaDias(fila.dias_laborables)}
        </span>
      )}

      {tipo === "salario" && "periodicidad" in fila && (
        <span className="text-muted-foreground">
          {ETIQUETA_PERIODICIDAD[fila.periodicidad]}
          {fila.confidencial ? " · confidencial" : ""}
        </span>
      )}
    </div>
  )
}

/** La cifra grande de la fila: horas en el contrato, importe en el salario. */
function CifraDe({
  tipo,
  fila,
}: {
  tipo: TipoVigencia
  fila: ContratoEmpleado | SalarioEmpleado
}) {
  if (tipo === "contrato" && "jornada_declarada_min" in fila) {
    return (
      <span className="font-mono text-[13.5px] font-semibold tabular-nums">
        {etiquetaJornada(fila.jornada_declarada_min)}
      </span>
    )
  }

  if ("importe_centavos" in fila) {
    return (
      <span className="font-mono text-[13.5px] font-semibold tabular-nums">
        {formatearMoneda(fila.importe_centavos, fila.moneda)}
      </span>
    )
  }

  return null
}
