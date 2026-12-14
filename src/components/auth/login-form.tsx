"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { iniciarSesionAction } from "@/lib/actions/auth"

/**
 * ENTRAR.
 *
 * Si la cuenta no tiene empresa, el servidor devuelve sesion = null y este
 * formulario manda a /onboarding: es el estado S2 del mapa, y es la diferencia
 * entre "no estas autenticado" y "estas autenticado pero te falta la empresa".
 */
export function LoginForm() {
  const [error, setError] = React.useState<string | null>(null)
  const [enviando, setEnviando] = React.useState(false)

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)

    const datos = new FormData(evento.currentTarget)
    const resultado = await iniciarSesionAction({
      email: datos.get("email"),
      password: datos.get("password"),
    })

    if (!resultado.ok) {
      setError(resultado.error)
      setEnviando(false)
      return
    }

    window.location.assign(resultado.sesion ? "/dashboard" : "/onboarding")
  }

  return (
    <form onSubmit={alEnviar} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Correo</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ana@tuempresa.mx"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  )
}