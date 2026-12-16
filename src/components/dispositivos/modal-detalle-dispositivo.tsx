import { Pildora } from "@/components/data-table/celdas/pildora"
import { fechaHora } from "@/types/marcajes"
import {
  ETIQUETA_ESTADO_DISPOSITIVO,
  TIPO_HIKVISION_ISAPI,
  TONO_ESTADO_DISPOSITIVO,
  type DispositivoLista,
} from "@/types/dispositivos"
import { Button } from "@/components/ui/button"

/**
 * DETALLE DE DISPOSITIVO (Guía 1.7).
 *
 * Dumb: no hace fetch ni edita. Usa la fila de la lista, que ya trae estado y
 * tiene_historial calculados en servidor.
 */
export function ModalDetalleDispositivo({
  dispositivo,
  onCerrar,
}: {
  dispositivo: DispositivoLista
  onCerrar: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/55 p-4 backdrop-blur-[1.5px] sm:items-center"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalle-dispositivo-titulo"
        onClick={(evento) => evento.stopPropagation()}
        className="my-4 w-full max-w-2xl rounded-lg border border-border bg-surface-overlay shadow-2xl"
      >
        <div aria-hidden className="h-[3px] bg-primary" />
        <header className="flex flex-col gap-1.5 border-b border-border px-5 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Dispositivos · detalle
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onCerrar}>
              ← Atrás
            </Button>
            <h2 id="detalle-dispositivo-titulo" className="text-base font-bold tracking-[-0.01em]">
              {dispositivo.nombre}
            </h2>
            <Pildora tono={TONO_ESTADO_DISPOSITIVO[dispositivo.estado]}>
              {ETIQUETA_ESTADO_DISPOSITIVO[dispositivo.estado]}
            </Pildora>
          </div>
        </header>

        <div className="space-y-4 px-5 py-4">
          <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Centro de trabajo</dt>
              <dd>{dispositivo.centro_nombre}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">NS</dt>
              <dd className="font-mono text-[12px]">{dispositivo.identificador}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Tipo</dt>
              <dd className="font-mono text-[12px]">{TIPO_HIKVISION_ISAPI}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Historial</dt>
              <dd>{dispositivo.tiene_historial ? "Con eventos o checadas" : "Sin eventos ni checadas"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Último latido</dt>
              <dd className="tabular-nums">{fechaHora(dispositivo.ultimo_latido_en)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Última checada</dt>
              <dd className="tabular-nums">{fechaHora(dispositivo.ultima_sincronizacion)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Creado</dt>
              <dd className="tabular-nums">{fechaHora(dispositivo.created_at)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Archivado</dt>
              <dd className="tabular-nums">{fechaHora(dispositivo.archivado_en)}</dd>
            </div>
          </dl>

          {dispositivo.tiene_historial && (
            <div className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[12.5px] text-muted-foreground">
              <strong className="text-foreground">Centro de trabajo bloqueado:</strong> hay eventos o checadas de
              este reloj. Para moverlo, archiva este dispositivo y crea uno nuevo con el mismo NS.
            </div>
          )}

          <div className="rounded-md border border-border bg-surface-2 px-3 py-2 text-[12.5px] text-muted-foreground">
            <strong className="text-foreground">Configuración no recuperable:</strong> la URL con token solo se
            mostró al crear o rotar el token. Si se perdió, rota el token desde la fila; no hay forma de leerla
            desde este detalle.
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onCerrar}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  )
}
