"use client"

import { useEffect } from "react"

import { Pildora } from "@/components/data-table/celdas/pildora"
import { Button } from "@/components/ui/button"
import {
  ETIQUETA_ESTADO_EVENTO,
  ETIQUETA_TIPO,
  fechaHora,
  type DetalleMarcaje,
} from "@/types/marcajes"

/**
 * EL DETALLE DEL MARCAJE — panel lateral con su evento origen (V8).
 *
 * ⭐ El valor probatorio es `evento_reloj`: el número que mandó el equipo, la clave de
 *    deduplicación, el crudo y quién decidió. La huella y su previo muestran la cadena;
 *    el marcaje es append-only, así que aquí no hay botón de editar ni borrar.
 */
function Dato({ etiqueta, valor, mono = false }: { etiqueta: string; valor: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </dt>
      <dd className={`mt-0.5 break-words text-[12.5px] text-foreground ${mono ? "font-mono text-[11.5px]" : ""}`}>
        {valor}
      </dd>
    </div>
  )
}

export function FichaMarcaje({
  detalle,
  onCerrar,
}: {
  detalle: DetalleMarcaje
  onCerrar: () => void
}) {
  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [onCerrar])

  const crudo = detalle.evidencia ? JSON.stringify(detalle.evidencia.crudo, null, 2) : null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-foreground/55 backdrop-blur-[1.5px]"
      onClick={onCerrar}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="marcaje-titulo"
        className="flex h-full w-full max-w-[520px] flex-col border-l border-border bg-surface-overlay shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex flex-col gap-1.5 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Marcaje
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="marcaje-titulo" className="text-base font-bold tracking-[-0.01em]">
              {detalle.empleado}
            </h2>
            <Pildora tono="neutro">{ETIQUETA_TIPO[detalle.tipo]}</Pildora>
            {detalle.excede_vigencia && <Pildora tono="aviso">Excede vigencia</Pildora>}
            <span className="ml-auto">
              <Button variant="ghost" size="sm" onClick={onCerrar} aria-label="Cerrar el marcaje">
                ✕
              </Button>
            </span>
          </div>
          <p className="text-[12.5px] text-muted-foreground">
            Número <span className="font-mono tabular-nums">{detalle.numero_empleado}</span> ·{" "}
            {fechaHora(detalle.ocurrido_en)}
          </p>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-4">
            {detalle.excede_vigencia && (
              <p className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[11.5px] leading-snug text-foreground">
                La persona está dada de baja en el padrón. La checada se conserva como evidencia; el
                aviso es derivado de <span className="font-mono">empleados.estado = &apos;baja&apos;</span>.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Dato etiqueta="Sucursal" valor={detalle.centro_nombre} />
              <Dato etiqueta="Canal" valor={detalle.canal_nombre} />
              <Dato etiqueta="Recibido" valor={fechaHora(detalle.recibido_en)} />
              <Dato etiqueta="Marca del dispositivo" valor={fechaHora(detalle.marca_dispositivo)} />
            </dl>

            <div>
              <h3 className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Cadena de huella
              </h3>
              <div className="mt-1 space-y-1 rounded-md border border-border bg-surface p-2.5">
                <p className="break-all font-mono text-[10.5px] leading-snug text-foreground">
                  {detalle.huella}
                </p>
                <p className="break-all font-mono text-[10.5px] leading-snug text-muted-foreground">
                  previo: {detalle.huella_previo ?? "— (primero del empleado)"}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Evento origen
              </h3>
              {detalle.evidencia ? (
                <div className="mt-1 space-y-3">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                    <Dato etiqueta="Clave" valor={detalle.evidencia.clave} mono />
                    <Dato
                      etiqueta="Estado"
                      valor={ETIQUETA_ESTADO_EVENTO[detalle.evidencia.estado]}
                    />
                    <Dato
                      etiqueta="Número en el reloj"
                      valor={detalle.evidencia.empleado_dispositivo}
                      mono
                    />
                    <Dato
                      etiqueta="Nombre en el reloj"
                      valor={detalle.evidencia.nombre_dispositivo ?? "—"}
                    />
                    <Dato etiqueta="Ocurrido" valor={fechaHora(detalle.evidencia.ocurrido_en)} />
                    <Dato etiqueta="Recibido" valor={fechaHora(detalle.evidencia.recibido_en)} />
                    <Dato
                      etiqueta="Decidido"
                      valor={
                        detalle.evidencia.decidido_en
                          ? `${fechaHora(detalle.evidencia.decidido_en)}${detalle.evidencia.decidido_por ? " · " + detalle.evidencia.decidido_por : ""}`
                          : "—"
                      }
                    />
                    <Dato etiqueta="Motivo" valor={detalle.evidencia.motivo ?? "—"} />
                  </dl>

                  <details className="rounded-md border border-border bg-surface p-2.5">
                    <summary className="cursor-pointer text-[11.5px] font-medium text-foreground">
                      Payload crudo del equipo
                    </summary>
                    {crudo && (
                      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-[10.5px] leading-snug text-muted-foreground">
                        {crudo}
                      </pre>
                    )}
                  </details>
                </div>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Sin evento origen visible. La RLS puede ocultar la evidencia si es de un empleado
                  fuera de tu alcance.
                </p>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
