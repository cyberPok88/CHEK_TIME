"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/**
 * EL MODAL DEL HUB (Guía 1.0).
 *
 * ⭐ Uno solo para tres trabajos: **alta**, **edición** y **confirmación**. No hay
 *    un `ModalCentro` ni un `ModalArea` — el contenido se le pasa como `children`.
 *
 * ⚠️ Reproduce el patrón de la 0.9/0.10 (velo, `role="dialog"`, Escape, clic fuera
 *    y `stopPropagation` en el cuerpo) para que el hub no introduzca una gramática
 *    distinta a la del resto del producto.
 */

export function ModalCatalogo({
  abierto,
  titulo,
  descripcion,
  children,
  onCerrar,
  ancho = "max-w-md",
}: {
  abierto: boolean
  titulo: string
  descripcion?: string
  children: React.ReactNode
  onCerrar: () => void
  ancho?: string
}) {
  React.useEffect(() => {
    if (!abierto) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, onCerrar])

  if (!abierto) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-catalogo-titulo"
        className={cn(
          "max-h-[90dvh] w-full overflow-y-auto rounded-lg border border-border bg-surface-raised p-5 shadow-xl",
          ancho,
        )}
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="modal-catalogo-titulo" className="text-sm font-semibold">
          {titulo}
        </h2>
        {descripcion && <p className="mt-0.5 text-[11px] text-muted-foreground">{descripcion}</p>}

        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}

/**
 * La confirmación de lo destructivo: archivar (con lo que depende) y borrar.
 *
 * ⚠️ El botón de confirmar es rojo sólo cuando la acción lo es. Archivar no es
 *    destructivo y pintarlo de rojo enseña a la gente a ignorar el rojo.
 */
export function ConfirmacionCatalogo({
  abierto,
  titulo,
  mensaje,
  etiquetaConfirmar = "Confirmar",
  peligrosa = false,
  ocupada = false,
  onConfirmar,
  onCerrar,
}: {
  abierto: boolean
  titulo: string
  mensaje: string
  etiquetaConfirmar?: string
  peligrosa?: boolean
  ocupada?: boolean
  onConfirmar: () => void
  onCerrar: () => void
}) {
  return (
    <ModalCatalogo abierto={abierto} titulo={titulo} onCerrar={onCerrar} ancho="max-w-sm">
      <p className="text-[12.5px] leading-relaxed text-muted-foreground">{mensaje}</p>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCerrar} disabled={ocupada}>
          Cancelar
        </Button>
        <Button
          type="button"
          size="sm"
          variant={peligrosa ? "destructive" : "default"}
          onClick={onConfirmar}
          disabled={ocupada}
        >
          {ocupada && <Spinner className="h-3.5 w-3.5" />}
          {etiquetaConfirmar}
        </Button>
      </div>
    </ModalCatalogo>
  )
}
