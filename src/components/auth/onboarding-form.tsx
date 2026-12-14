"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { provisionarEmpresaAction } from "@/lib/actions/auth"
import { ZONAS, ZONA_POR_OMISION } from "@/lib/config/zonas"

/**
 * ALTA DE LA EMPRESA.
 *
 * ⚠️ Las zonas horarias ya NO viven aquí: desde la Guía 1.0 están en
 *    `lib/config/zonas.ts`, porque las necesitan TRES consumidores —el alta, la
 *    identidad de la empresa y cada centro—. Una lista copiada en cada uno acaba
 *    ofreciendo zonas distintas.
 *
 * ⚠️ Son nombres IANA reales: la función del alta las valida contra
 *    `pg_timezone_names` y rechaza cualquier otra, porque una zona inválida no rompe
 *    el alta — rompe el CÁLCULO de la jornada meses después.
 */

export function OnboardingForm() {
  const [error, setError] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)

    const datos = new FormData(evento.currentTarget)
    const resultado = await provisionarEmpresaAction({
      razonSocial: datos.get("razonSocial"),
      rfc: datos.get("rfc"),
      nombreCentro: datos.get("nombreCentro"),
      zonaHoraria: datos.get("zonaHoraria"),
    })

    if (!resultado.ok) {
      setError(resultado.error)
      setEnviando(false)
      return
    }

    window.location.assign("/dashboard")
  }

  return (
    <form onSubmit={alEnviar} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="razonSocial">Razón social</Label>
        <Input
          id="razonSocial"
          name="razonSocial"
          placeholder="Mi Empresa SA de CV"
          autoComplete="organization"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rfc">RFC</Label>
        <Input
          id="rfc"
          name="rfc"
          placeholder="ABC010101AB1"
          maxLength={13}
          autoCapitalize="characters"
          className="font-mono uppercase"
          required
        />
        <p className="text-xs text-muted-foreground">
          12 caracteres si es persona moral, 13 si eres persona física.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="zonaHoraria">Zona horaria</Label>
        <select
          id="zonaHoraria"
          name="zonaHoraria"
          defaultValue={ZONA_POR_OMISION}
          className="flex h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {ZONAS.map((z) => (
            <option key={z.valor} value={z.valor}>
              {z.etiqueta}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Decide cómo se calculan todas tus jornadas. Cámbiala antes de empezar a registrar.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nombreCentro">Nombre de tu centro de trabajo</Label>
        <Input id="nombreCentro" name="nombreCentro" defaultValue="Matriz" required />
        <p className="text-xs text-muted-foreground">
          Es el primero; podrás añadir más desde configuración.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? "Creando tu empresa…" : "Crear mi empresa"}
      </Button>
    </form>
  )
}