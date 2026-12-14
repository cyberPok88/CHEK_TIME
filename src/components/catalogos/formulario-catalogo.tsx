"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { guardarCatalogo } from "@/lib/actions/catalogos"
import { cn } from "@/lib/utils"
import type { CampoConfig, ConfigCatalogo, OpcionCampo, RegistroCatalogo } from "@/types/catalogos"

/**
 * EL FORMULARIO GENÉRICO (Guía 1.0).
 *
 * ⭐ Uno solo para los siete catálogos: pinta lo que dice `config.campos` y decide
 *    por el `tipo` de cada campo. No hay un `FormularioCentro` ni un `FormularioArea`.
 *
 * ⚠️ `soloAlta` no viaja en una edición: el campo se pinta deshabilitado y su valor
 *    no entra al payload. La acción lo vuelve a filtrar — dos candados, no uno.
 *
 * ⚠️ Los números y los switches viajan como texto/booleano y los COERCE el esquema
 *    Zod (`z.coerce`). Así el formulario no repite la conversión que ya valida.
 */

type Valores = Record<string, unknown>

const ETIQUETA_SWITCH = "inline-flex items-center gap-2 text-xs text-foreground"

function valorInicial(campo: CampoConfig, valores: Valores | undefined, modoAlta: boolean): unknown {
  const actual = valores?.[campo.nombre]
  if (actual !== undefined && actual !== null) return actual
  if (campo.tipo === "switch") return false
  if (campo.tipo === "casillas") return []
  if (!modoAlta && campo.soloAlta) return ""
  return ""
}

export function FormularioCatalogo({
  config,
  valores,
  id,
  opciones,
  onHecho,
  onCancelar,
}: {
  config: ConfigCatalogo
  /** Los valores de la fila que se edita. Sin esto, el formulario es de alta. */
  valores?: Valores
  id?: string | null
  /** Opciones que dependen de otros datos (los centros del select). */
  opciones?: Record<string, readonly OpcionCampo[]>
  onHecho: (aviso: string) => void
  onCancelar?: () => void
}) {
  const modoAlta = !id
  const [estado, setEstado] = React.useState<Valores>(() =>
    Object.fromEntries(config.campos.map((campo) => [campo.nombre, valorInicial(campo, valores, modoAlta)])),
  )
  const [error, setError] = React.useState<string | null>(null)
  const [guardando, setGuardando] = React.useState(false)

  const cambiar = (nombre: string, valor: unknown) =>
    setEstado((previo) => ({ ...previo, [nombre]: valor }))

  const alternarCasilla = (nombre: string, valor: string) =>
    setEstado((previo) => {
      const actuales = Array.isArray(previo[nombre]) ? (previo[nombre] as string[]) : []
      const siguiente = actuales.includes(valor)
        ? actuales.filter((item) => item !== valor)
        : [...actuales, valor]
      return { ...previo, [nombre]: siguiente }
    })

  const alEnviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setError(null)
    setGuardando(true)

    // `soloAlta` fuera del payload cuando se edita.
    const payload: Valores = {}
    for (const definicion of config.campos) {
      if (!modoAlta && definicion.soloAlta) continue
      payload[definicion.nombre] = estado[definicion.nombre]
    }

    const resultado = await guardarCatalogo(config.clave, id ?? null, payload)
    setGuardando(false)

    if (!resultado.ok) {
      setError(resultado.error)
      return
    }

    onHecho(resultado.aviso)
  }

  return (
    <form onSubmit={alEnviar} className="space-y-3.5" noValidate>
      {config.campos.map((definicion) => {
        const bloqueado = !modoAlta && definicion.soloAlta
        const valor = estado[definicion.nombre]
        const idCampo = `${config.clave}-${definicion.nombre}`

        return (
          <div key={definicion.nombre} className="space-y-1.5">
            <Label htmlFor={idCampo} className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {definicion.etiqueta}
              {definicion.requerido && <span className="ml-1 text-destructive">*</span>}
            </Label>

            {definicion.tipo === "select" ? (
              <select
                id={idCampo}
                name={definicion.nombre}
                value={String(valor ?? "")}
                disabled={bloqueado}
                onChange={(evento) => cambiar(definicion.nombre, evento.target.value)}
                className={cn(
                  "flex h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bloqueado && "cursor-not-allowed opacity-60",
                )}
              >
                <option value="">{definicion.requerido ? "Elige…" : "— sin centro (toda la empresa) —"}</option>
                {(opciones?.[definicion.nombre] ?? definicion.opciones ?? []).map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
            ) : definicion.tipo === "switch" ? (
              <label className={ETIQUETA_SWITCH}>
                <input
                  id={idCampo}
                  name={definicion.nombre}
                  type="checkbox"
                  checked={Boolean(valor)}
                  disabled={bloqueado}
                  onChange={(evento) => cambiar(definicion.nombre, evento.target.checked)}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                />
                {definicion.ayuda ?? definicion.etiqueta}
              </label>
            ) : definicion.tipo === "casillas" ? (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={definicion.etiqueta}>
                {(definicion.opciones ?? []).map((opcion) => {
                  const elegida = Array.isArray(valor) && (valor as string[]).includes(opcion.valor)
                  return (
                    <button
                      key={opcion.valor}
                      type="button"
                      aria-pressed={elegida}
                      onClick={() => alternarCasilla(definicion.nombre, opcion.valor)}
                      className={cn(
                        "inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-medium transition-colors",
                        elegida
                          ? "border-transparent bg-primary text-primary-fg"
                          : "border-border bg-surface text-muted-foreground hover:bg-hover-background",
                      )}
                    >
                      {opcion.etiqueta}
                    </button>
                  )
                })}
              </div>
            ) : (
              <Input
                id={idCampo}
                name={definicion.nombre}
                type={definicion.tipo === "numero" ? "number" : definicion.tipo === "fecha" ? "date" : "text"}
                inputMode={definicion.tipo === "numero" ? "numeric" : undefined}
                min={definicion.min}
                max={definicion.max}
                value={String(valor ?? "")}
                disabled={bloqueado}
                required={definicion.requerido}
                onChange={(evento) => cambiar(definicion.nombre, evento.target.value)}
              />
            )}

            {definicion.ayuda && definicion.tipo !== "switch" && (
              <p className="text-[10.5px] leading-snug text-muted-foreground">{definicion.ayuda}</p>
            )}
            {bloqueado && (
              <p className="text-[10.5px] text-muted-foreground">
                No se puede cambiar después de crear.
              </p>
            )}
          </div>
        )
      })}

      {error && (
        <p role="alert" className="text-[11.5px] text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancelar && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </Button>
        )}
        <Button type="submit" size="sm" disabled={guardando}>
          {guardando && <Spinner className="h-3.5 w-3.5" />}
          Guardar
        </Button>
      </div>
    </form>
  )
}

/** Los valores de una fila, listos para el formulario. */
export function valoresDeFila(fila: RegistroCatalogo | null | undefined): Valores | undefined {
  if (!fila) return undefined
  return { ...fila }
}

/** El nombre del campo que sirve de título en el modal. */
export function tituloDeFila(config: ConfigCatalogo, fila: RegistroCatalogo | null | undefined): string {
  if (!fila) return config.nombre
  const preferido = fila.nombre ?? fila.razon_social ?? fila.clave
  return typeof preferido === "string" && preferido !== "" ? preferido : config.nombre
}
