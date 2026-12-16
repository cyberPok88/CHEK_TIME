"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ignorarHuerfanas } from "@/lib/actions/marcajes"
import type { HuerfanaBandeja } from "@/types/marcajes"

/**
 * IGNORAR las checadas sin identificar de un número.
 *
 * ⚠️ No se borra la evidencia: el estado pasa a `ignorada` con `decidido_en`,
 *    `decidido_por` y un motivo de 3 a 200 caracteres (R7). `ignorada` es terminal en la
 *    1.3: reabrirla sería una corrección de la 1.4+.
 *
 * ⭐ Los motivos frecuentes son chips para no teclear de más; el texto sigue siendo
 *    libre. El motivo es lo que le explica a la siguiente persona por qué no está.
 */
const CHIPS = ["Visita", "Prueba", "Administrador del equipo", "Otro"]

export function ModalIgnorar({
  huerfana,
  onCerrar,
  onGuardado,
}: {
  huerfana: HuerfanaBandeja
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [motivo, setMotivo] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const guardar = async () => {
    setGuardando(true)
    setError(null)
    const resultado = await ignorarHuerfanas({
      numero: huerfana.empleado_dispositivo,
      motivo,
    })
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }
    onGuardado(resultado.aviso)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 sm:items-center"
      onClick={() => {
        if (!guardando) onCerrar()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ignorar-titulo"
        className="w-full max-w-md rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="ignorar-titulo" className="text-sm font-semibold">
          Ignorar checadas del número{" "}
          <span className="font-mono">{huerfana.empleado_dispositivo}</span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Se marcarán{" "}
          <b className="text-foreground">
            {huerfana.checadas} checada{huerfana.checadas === 1 ? "" : "s"} sin identificar
          </b>{" "}
          como ignoradas. No se borra la evidencia y no se generan marcajes; el motivo queda
          guardado con quién lo decidió.
        </p>

        <div className="mt-4">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Motivo
          </span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {CHIPS.map((chip) => (
              <Button
                key={chip}
                type="button"
                size="sm"
                variant={motivo === chip ? "default" : "outline"}
                onClick={() => setMotivo(chip === "Otro" ? "" : chip)}
              >
                {chip}
              </Button>
            ))}
          </div>
          <Input
            id="ignorar-motivo"
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
            maxLength={200}
            placeholder="Escribe el motivo (mínimo 3 caracteres)…"
            aria-label="Motivo para ignorar"
            className="mt-2"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{motivo.trim().length}/200</p>
        </div>

        {error && (
          <p className="mt-3 rounded-md border border-destructive/40 bg-destructive-bg px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => void guardar()}
            disabled={guardando || motivo.trim().length < 3}
          >
            {guardando ? "Ignorando…" : "Ignorar checadas"}
          </Button>
        </div>
      </div>
    </div>
  )
}
