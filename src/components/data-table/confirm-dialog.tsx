"use client"

import { useEffect, useRef } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/**
 * Confirmación de una acción que no se deshace.
 *
 * ⚠️ Sin Radix: `@radix-ui/react-dialog` no está instalado y la 0.8 no agrega
 *    dependencias. Aquí basta overlay + role="dialog" + Escape + foco inicial.
 *
 * ⚠️ El foco inicial va en CANCELAR, no en confirmar: alguien que pulsa Enter
 *    por reflejo no debe cerrar un periodo. La acción destructiva nunca es la
 *    opción por defecto.
 *
 * ⚠️ El texto del botón dice el VERBO («Cerrar periodo»), no «Aceptar»: es la
 *    última oportunidad de que alguien lea qué va a pasar.
 */
export function ConfirmDialog({
  abierto,
  titulo,
  descripcion,
  textoConfirmar = "Continuar",
  textoCancelar = "Cancelar",
  peligroso = false,
  cargando = false,
  onConfirmar,
  onCancelar,
}: {
  abierto: boolean
  titulo: string
  descripcion: string
  textoConfirmar?: string
  textoCancelar?: string
  peligroso?: boolean
  cargando?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const cancelar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return

    cancelar.current?.focus()

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !cargando) onCancelar()
    }

    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [abierto, cargando, onCancelar])

  if (!abierto) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={() => {
        if (!cargando) onCancelar()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmacion-titulo"
        aria-describedby="confirmacion-descripcion"
        className={cn(
          "w-full max-w-md rounded-lg border border-border bg-surface-raised p-5 shadow-xl",
        )}
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {peligroso && (
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-destructive-bg text-destructive">
              <AlertTriangle aria-hidden className="h-4 w-4" />
            </span>
          )}

          <div className="min-w-0">
            <h2 id="confirmacion-titulo" className="text-sm font-semibold">
              {titulo}
            </h2>
            <p
              id="confirmacion-descripcion"
              className="mt-1 text-xs leading-relaxed text-muted-foreground"
            >
              {descripcion}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button ref={cancelar} variant="ghost" size="sm" onClick={onCancelar} disabled={cargando}>
            {textoCancelar}
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={onConfirmar}
            disabled={cargando}
            className={cn(peligroso && "bg-destructive text-destructive-fg hover:bg-destructive/90")}
          >
            {cargando && <Spinner className="mr-1.5 h-3.5 w-3.5" />}
            {textoConfirmar}
          </Button>
        </div>
      </div>
    </div>
  )
}
