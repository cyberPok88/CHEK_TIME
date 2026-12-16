"use client"

import { useEffect, useState } from "react"

import { FiltroSelect } from "@/components/data-table/filtros/filtro-select"
import { SegmentedControl } from "@/components/data-table/filtros/segmented-control"
import { Button } from "@/components/ui/button"
import { guardarPatronMarcaje } from "@/lib/actions/marcajes"
import { PUNTOS_PATRON, type AmbitoPatron, type PatronVigente } from "@/types/marcajes"
import type { CentroOpcion } from "@/types/usuarios"

/**
 * EL PATRÓN DE MARCAJE — cuántos puntos tiene la secuencia.
 *
 * ⭐ La empresa tiene un valor (default 4) y una sucursal puede tener su override. El
 *    patrón se aplica a las checadas nuevas y a las que todavía no se materializan; los
 *    marcajes ya materializados NO se reclasifican (I11): `marcajes` es append-only.
 *
 * ⚠️ «Sucursal» es el vocabulario de la pantalla; en la base la columna es `id_centro`.
 */
export function ModalPatron({
  patron,
  centros,
  onCerrar,
  onGuardado,
}: {
  patron: PatronVigente
  centros: CentroOpcion[]
  onCerrar: () => void
  onGuardado: (aviso: string) => void
}) {
  const [ambito, setAmbito] = useState<AmbitoPatron>("empresa")
  const [idCentro, setIdCentro] = useState(centros[0]?.id ?? "")
  const [puntos, setPuntos] = useState(String(patron.empresa))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardando) onCerrar()
    }
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const puntosDe = (nuevoAmbito: AmbitoPatron, centro: string): number => {
    if (nuevoAmbito === "empresa") return patron.empresa
    return patron.overrides.find((override) => override.id_centro === centro)?.puntos ?? patron.empresa
  }

  const cambiarAmbito = (valor: string) => {
    const nuevo = valor === "sucursal" ? "sucursal" : "empresa"
    const centro = idCentro || centros[0]?.id || ""
    setAmbito(nuevo)
    if (nuevo === "sucursal" && !idCentro) setIdCentro(centro)
    setPuntos(String(puntosDe(nuevo, centro)))
  }

  const cambiarCentro = (centro: string) => {
    setIdCentro(centro)
    setPuntos(String(puntosDe("sucursal", centro)))
  }

  const guardar = async () => {
    if (ambito === "sucursal" && !idCentro) {
      setError("Elige la sucursal a la que aplica el patrón.")
      return
    }
    const numero = Number(puntos)
    if (!PUNTOS_PATRON.includes(numero)) {
      setError("Elige un patrón de 2, 4, 6, 8, 10 o 12 puntos.")
      return
    }

    setGuardando(true)
    setError(null)
    const resultado = await guardarPatronMarcaje({
      ambito,
      idCentro: ambito === "sucursal" ? idCentro : null,
      puntos: numero,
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
        aria-labelledby="patron-titulo"
        className="w-full max-w-md rounded-lg border border-border bg-surface-raised p-5 shadow-xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="patron-titulo" className="text-sm font-semibold">
          Patrón de marcaje
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Define cuántos puntos tiene la secuencia de una persona: ENTRADA, alternando salida y
          regreso de comer, y SALIDA en el punto N. La empresa es el default; una sucursal puede
          tener su propio valor.
        </p>

        <div className="mt-4 space-y-3">
          <SegmentedControl
            valor={ambito}
            onCambiar={cambiarAmbito}
            etiqueta="Ámbito"
            opciones={[
              { valor: "empresa", etiqueta: "Empresa" },
              { valor: "sucursal", etiqueta: "Sucursal" },
            ]}
          />

          {ambito === "sucursal" && (
            <FiltroSelect
              etiqueta="Sucursal"
              valor={idCentro}
              onCambiar={cambiarCentro}
              opciones={centros.map((centro) => ({ valor: centro.id, etiqueta: centro.nombre }))}
              placeholder="Elige la sucursal"
            />
          )}

          <FiltroSelect
            etiqueta="Puntos"
            valor={puntos}
            onCambiar={setPuntos}
            opciones={PUNTOS_PATRON.map((numero) => ({
              valor: String(numero),
              etiqueta: `${numero} puntos`,
            }))}
            placeholder="Elige…"
          />
        </div>

        <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
          Patrón vigente de la empresa: <b className="text-foreground">{patron.empresa} puntos</b>.
          {patron.overrides.length > 0
            ? ` Overrides: ${patron.overrides
                .map(
                  (override) =>
                    `${centros.find((centro) => centro.id === override.id_centro)?.nombre ?? override.id_centro} (${override.puntos})`,
                )
                .join(", ")}.`
            : " Sin overrides por sucursal."}
        </p>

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
            size="sm"
            onClick={() => void guardar()}
            disabled={guardando || (ambito === "sucursal" && !idCentro) || !puntos}
          >
            {guardando ? "Guardando…" : "Guardar patrón"}
          </Button>
        </div>
      </div>
    </div>
  )
}
