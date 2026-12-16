"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { ConfiguracionIngesta } from "@/types/dispositivos"

/**
 * CONFIGURACIÓN DE INGESTA (Guía 1.7).
 *
 * Muestra la URL con token UNA VEZ. No hay QR ni enlace de descarga del agente.
 * El componente no guarda la configuración en el padre; solo el padre decide
 * cuándo abrirlo/cerrarlo.
 */
export function ModalConfiguracion({
  configuracion,
  onCerrar,
}: {
  configuracion: ConfiguracionIngesta
  onCerrar: () => void
}) {
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(configuracion.url)
      setCopiado(true)
      toast.success("URL copiada")
    } catch {
      toast.error("No se pudo copiar la URL; selecciónala y cópiala a mano.")
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/55 p-4 backdrop-blur-[1.5px] sm:items-center"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="configuracion-titulo"
        onClick={(evento) => evento.stopPropagation()}
        className="my-4 w-full max-w-2xl rounded-lg border border-border bg-surface-overlay shadow-2xl"
      >
        <div aria-hidden className="h-[3px] bg-primary" />
        <header className="flex flex-col gap-1.5 border-b border-border px-5 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
            Dispositivos · configuración
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onCerrar}>
              ← Atrás
            </Button>
            <h2 id="configuracion-titulo" className="text-base font-bold tracking-[-0.01em]">
              Configuración de ingesta
            </h2>
          </div>
        </header>

        <div className="space-y-3 px-5 py-4">
          <p className="text-[13px]">
            <strong>{configuracion.nombre}</strong> · Centro de trabajo: {configuracion.centro_nombre} · NS{" "}
            <span className="font-mono text-[12px]">{configuracion.ns}</span>
          </p>

          <div className="rounded-md border border-warning/40 bg-warning-bg/40 px-3 py-2 text-[12.5px] text-muted-foreground">
            <strong className="text-foreground">Guarda esta URL ahora.</strong> Por seguridad no se vuelve a
            mostrar; si la pierdes, rota el token. Esta es la única vez que el token está en claro.
          </div>

          <code className="block max-h-40 overflow-y-auto break-all rounded-md border border-border bg-surface-2 px-3 py-2 font-mono text-[11.5px] leading-relaxed">
            {configuracion.url}
          </code>

          <p className="text-[12px] text-muted-foreground">
            <strong className="text-foreground">El agente no se descarga desde aquí.</strong> El técnico ya lo
            tiene en su equipo. La app confirmará “En línea” con el latido (cada 30 s; se considera fuera de
            línea a los 2 min) o con una checada de prueba.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button type="button" size="sm" onClick={() => void copiar()}>
            {copiado ? "Copiado" : "Copiar URL"}
          </Button>
        </div>
      </div>
    </div>
  )
}
