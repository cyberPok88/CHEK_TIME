"use client"

import { RadioTower } from "lucide-react"

import { TABLA } from "@/components/data-table/estilos-tabla"
import { Button } from "@/components/ui/button"
import { fechaCorta, type Huerfana } from "@/types/empleados"

/**
 * PERSONAS DEL RELOJ QUE NO ESTÁN EN EL PADRÓN — bloque **canónico** de la 1.1.
 *
 * El reloj empuja checadas con un número; si ese número no existe en el padrón, la persona
 * **está en el equipo y no en la app**. Este bloque lo dice y ofrece el alta con el número
 * **del equipo** prellenado (R2: si la app propusiera otro, todas sus marcadas seguirían
 * huérfanas y el alta no serviría de nada).
 *
 * **Por qué es canon y no un aviso provisional:** detectar a quien falta y proponer su alta es
 * trabajo del **padrón** — es el objetivo O7 de la guía (*«que la checada de un número
 * desconocido tenga dónde convertirse en alta»*). Que la checada exista o no es asunto de la
 * 1.3; que la persona exista en el padrón es asunto de aquí.
 *
 * Dos grupos, y la distinción importa:
 *   1. **Pendientes**: el número no está en el padrón → «Dar de alta».
 *   2. **Ya identificadas**: el número **sí** está en el padrón pero sus checadas viejas siguen
 *      sin ligar — `v_huerfanas` se calcula desde `evento_reloj` y no sabe del padrón. Se avisan
 *      en vez de esconderse: borrarlas de la vista sin decirlo sería peor que el hueco.
 *
 * ⚠️ **Lo que NO hace este panel:** ligar por sí mismo las checadas viejas al empleado recién
 *    creado. Eso lo dispara la **página** de Empleados al recibir `onGuardado`: llama
 *    `vincularHuerfanas({ origen: 'alta' })` de la 1.3 (RN-6). Las checadas **nuevas** de esa
 *    persona ya caen ligadas desde el primer dedo; las **ya identificadas** se vinculan en
 *    Marcajes → Sin identificar.
 */

const ETIQUETA =
  "rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em]"

export function PanelHuerfanas({
  huerfanas,
  numerosEnPadron,
  puedeCrear,
  onDarDeAlta,
}: {
  huerfanas: Huerfana[]
  /** Los números que YA están en el padrón. */
  numerosEnPadron: string[]
  puedeCrear: boolean
  /** Abre el alta con el número y el nombre del reloj ya puestos. */
  onDarDeAlta: (numero: string, nombre: string) => void
}) {
  if (huerfanas.length === 0) return null

  const normalizar = (numero: string) => numero.trim().toUpperCase()
  const enPadron = new Set(numerosEnPadron.map(normalizar))

  const pendientes = huerfanas.filter((fila) => !enPadron.has(normalizar(fila.empleado_dispositivo)))
  const yaIdentificadas = huerfanas.filter((fila) =>
    enPadron.has(normalizar(fila.empleado_dispositivo)),
  )

  const checadas = pendientes.reduce((total, fila) => total + fila.checadas, 0)
  const checadasSinLigar = yaIdentificadas.reduce((total, fila) => total + fila.checadas, 0)

  return (
    <section
      aria-label="Personas del reloj que no están en el padrón"
      className="max-w-4xl overflow-hidden rounded-lg border border-warning/40 bg-warning-bg/40"
    >
      {pendientes.length > 0 && (
        <>
          <header className="flex flex-wrap items-center gap-2 border-b border-warning/30 px-4 py-2.5">
            <RadioTower aria-hidden className="h-4 w-4 shrink-0 text-warning" />
            <h2 className="text-[13.5px] font-semibold text-foreground">
              {pendientes.length === 1
                ? "Una persona del reloj no está en el padrón"
                : `${pendientes.length} personas del reloj no están en el padrón`}
            </h2>
            <span className={`${ETIQUETA} border-warning/40 bg-surface text-warning`}>
              {checadas} {checadas === 1 ? "checada" : "checadas"} sin identificar
            </span>
          </header>

          <div className="px-4 py-3">
            <p className="mb-2.5 text-[12px] leading-snug text-muted-foreground">
              El reloj ya las mandó y están guardadas. Da de alta a la persona{" "}
              <b className="text-foreground">con este número</b> —es el que el equipo va a seguir
              mandando— y sus checadas nuevas quedarán ligadas a su expediente.
            </p>

            <div className={TABLA.contenedor}>
              <div className={TABLA.scroll}>
                <table className={TABLA.tabla}>
                  <thead className={TABLA.encabezado}>
                    <tr>
                      <th className={TABLA.th}>Número</th>
                      <th className={TABLA.th}>Nombre en el reloj</th>
                      <th className={`${TABLA.th} text-right`}>Checadas</th>
                      <th className={TABLA.th}>Última</th>
                      <th className={TABLA.th}>
                        <span className="sr-only">Acción</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendientes.map((fila) => (
                      <tr key={fila.empleado_dispositivo} className={TABLA.fila}>
                        <td className={`${TABLA.td} ${TABLA.tdNumero} font-semibold`}>
                          {fila.empleado_dispositivo}
                        </td>
                        <td className={`${TABLA.td} text-muted-foreground`}>
                          {fila.nombre_dispositivo ?? "—"}
                        </td>
                        <td className={`${TABLA.td} ${TABLA.tdNumero} text-right`}>
                          {fila.checadas}
                        </td>
                        <td className={`${TABLA.td} ${TABLA.tdNumero} text-muted-foreground`}>
                          {fechaCorta(fila.ultima.slice(0, 10))}
                        </td>
                        <td className={`${TABLA.td} ${TABLA.tdAcciones}`}>
                          <div className={TABLA.acciones}>
                            <Button
                              size="sm"
                              onClick={() =>
                                onDarDeAlta(fila.empleado_dispositivo, fila.nombre_dispositivo ?? "")
                              }
                              disabled={!puedeCrear}
                              title={
                                puedeCrear
                                  ? `Dar de alta con el número ${fila.empleado_dispositivo}`
                                  : "Tu rol no da de alta empleados"
                              }
                            >
                              Dar de alta
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {yaIdentificadas.length > 0 && (
        <div className="flex flex-wrap items-start gap-2 border-warning/30 px-4 py-2.5 [&:not(:first-child)]:border-t">
          <span className={`${ETIQUETA} mt-0.5 border-border bg-surface text-muted-foreground`}>
            ya identificadas
          </span>
          <p className="max-w-prose text-[11.5px] leading-snug text-muted-foreground">
            {checadasSinLigar} {checadasSinLigar === 1 ? "checada" : "checadas"} de{" "}
            <b className="font-mono text-foreground">
              {yaIdentificadas.map((fila) => fila.empleado_dispositivo).join(" · ")}
            </b>{" "}
            {yaIdentificadas.length === 1
              ? "es de una persona que ya está"
              : "son de personas que ya están"}{" "}
            en el padrón, pero sus checadas <b className="text-foreground">anteriores</b> al alta
            quedaron sin ligar. Unirlas a su expediente es la{" "}
            <b className="text-foreground">vinculación retroactiva</b>, ya disponible en Marcajes →
            Sin identificar. Las checadas nuevas de esa persona ya caen ligadas (y el alta desde
            esta bandeja ya liga las previas).
          </p>
        </div>
      )}
    </section>
  )
}
