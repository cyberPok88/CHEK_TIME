"use client"

import { useEffect } from "react"

import { Pildora, type TonoPildora } from "@/components/data-table/celdas/pildora"
import { Button } from "@/components/ui/button"
import {
  ETIQUETA_ESTADO_EVENTO,
  fechaHora,
  type EstadoEvento,
  type HuerfanaBandeja,
} from "@/types/marcajes"

/**
 * LAS CHECADAS DE UN NÚMERO — panel lateral de la bandeja.
 *
 * ⭐ Es la evidencia cruda: una fila por `evento_reloj` del número, con su estado y si ya
 *    tiene marcaje. Click en la fila de la bandeja lo abre; aquí no se liga ni se ignora
 *    (eso lo hacen los modales, que tienen su propio contexto).
 */
const TONO: Record<EstadoEvento, TonoPildora> = {
  sin_identificar: "aviso",
  asignada: "info",
  alta_creada: "info",
  ignorada: "neutro",
}

export function PanelChecadasNumero({
  huerfana,
  onCerrar,
}: {
  huerfana: HuerfanaBandeja
  onCerrar: () => void
}) {
  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [onCerrar])

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-foreground/55 backdrop-blur-[1.5px]"
      onClick={onCerrar}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="checadas-titulo"
        className="flex h-full w-full max-w-[460px] flex-col border-l border-border bg-surface-overlay shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex flex-col gap-1.5 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Reloj
          </div>
          <div className="flex items-center gap-2">
            <h2 id="checadas-titulo" className="text-base font-bold tracking-[-0.01em]">
              Checadas del número{" "}
              <span className="font-mono">{huerfana.empleado_dispositivo}</span>
            </h2>
            <span className="ml-auto">
              <Button variant="ghost" size="sm" onClick={onCerrar} aria-label="Cerrar las checadas">
                ✕
              </Button>
            </span>
          </div>
          <p className="text-[12.5px] text-muted-foreground">
            {huerfana.checadas} sin ligar · {huerfana.total} en total · nombre en el reloj:{" "}
            {huerfana.nombre_dispositivo ?? "—"}
          </p>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {huerfana.eventos.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No hay checadas visibles de este número. La evidencia puede estar fuera de tu alcance.
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
              {huerfana.eventos.map((evento) => (
                <li key={evento.id} className="flex flex-col gap-1 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11.5px] tabular-nums text-muted-foreground">
                      {fechaHora(evento.ocurrido_en)}
                    </span>
                    <Pildora tono={TONO[evento.estado]}>
                      {ETIQUETA_ESTADO_EVENTO[evento.estado]}
                    </Pildora>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      {evento.id_marcaje ? "Materializada" : "Sin materializar"}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">
                    Nombre en el reloj:{" "}
                    <span className="text-foreground">{evento.nombre_dispositivo ?? "—"}</span>
                  </div>
                  {evento.motivo && (
                    <div className="text-[11.5px] text-muted-foreground">
                      Motivo: <span className="text-foreground">{evento.motivo}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}
